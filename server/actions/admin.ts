import bcrypt from "bcryptjs";
import { invalidate as revalidateTag } from "../cache";
import { redirect } from "../ctx";
import { z } from "zod";
import { db } from "../lib/db";
import { assertCan, assertUser, audit, authConfigured, createSession, destroySession, getSessionUser, type SessionUser } from "../lib/auth";
import { PRESETS, can, isScoped, ownOnly, sanitizePermissions, sectionLabel } from "@/lib/permissions";
import { assertInScope } from "../lib/scope";
import { rateLimit } from "../lib/rate-limit";
import { clientIp, hashIp } from "../lib/request";
import { carSchema, firstError, passwordSchema, settingsSchema } from "@/lib/validation";
import { carTitle, slugify } from "@/lib/format";
import { createUploadTickets, deleteImageFiles, isPhotoBase, type UploadTicket } from "../lib/images";
import { randomHex } from "@/lib/crypto";
import { LEAD_STATUSES, CAR_STATUSES } from "@/lib/constants";
import { SETTING_KEYS } from "@/lib/site";
import { ROTATION_KEYS } from "../lib/placement";
import { AD_PLACEMENTS, isSafeAdHref } from "@/lib/adConfig";
import { matchCarForRequirement, matchRequirementsForCar } from "../lib/requirements";

export type ActionResult = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; id?: string; message?: string } | null;

const NO_PERMISSION = "You do not have permission to do this. Ask an admin.";

// Precomputed hash so timing is similar whether or not the email exists
let dummyHash: string | null = null;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash("timing-equaliser-not-a-password", 12));

/* ───────────── AUTH ───────────── */

export async function login(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  if (!authConfigured()) {
    console.error("Admin login blocked: AUTH_SECRET is missing or shorter than 32 characters.");
    return { error: "Admin login is not set up on this server yet (AUTH_SECRET is missing). Add it in the hosting environment variables and redeploy." };
  }
  const email = String(form.get("email") || "").toLowerCase().trim().slice(0, 120);
  const password = String(form.get("password") || "").slice(0, 200);
  const ip = await hashIp(clientIp());

  const byIp = await rateLimit(`login-ip:${ip}`, 10, 15 * 60 * 1000);
  const byEmail = await rateLimit(`login-email:${email}`, 5, 15 * 60 * 1000);
  if (!byIp.ok || !byEmail.ok) {
    return { error: `Too many attempts. Try again in ${Math.ceil(Math.max(byIp.retryAfter, byEmail.retryAfter) / 60)} minutes.` };
  }

  const prisma = await db();
  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  const valid = await bcrypt.compare(password, user?.passwordHash || (await getDummyHash()));
  if (!user || !valid || !user.active) {
    await audit(null, "login.failed", email);
    return { error: "Invalid email or password." };
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user);
  await audit({ id: user.id, email: user.email }, "login.success");
  redirect("/admin");
}

export async function logout() {
  const u = await getSessionUser();
  await audit(u, "logout");
  await destroySession();
  redirect("/admin/login");
}

/* ───────────── CARS ───────────── */

async function uniqueSlug(base: string, excludeId?: string) {
  const prisma = await db();
  let slug = base || "car";
  for (let i = 2; i < 100; i++) {
    const hit = await prisma.car.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

const MAX_IMAGES = 30;

/** Signed Cloudinary upload forms: the browser sends photos straight there (see lib/uploadPhotos.ts). */
export async function getUploadTickets(count: number): Promise<{ url: string; tickets: UploadTicket[] } | { error: string }> {
  try {
    const u = await assertUser();
    if (!(can(u.perms, "cars", "create") || can(u.perms, "cars", "edit") || can(u.perms, "ads", "create") || can(u.perms, "ads", "edit"))) return { error: NO_PERMISSION };
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  if (!Number.isInteger(count) || count < 1 || count > MAX_IMAGES) return { error: `Up to ${MAX_IMAGES} photos at a time.` };
  try {
    return await createUploadTickets(count);
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Photo upload is not available." };
  }
}

/** A photo the browser already uploaded: {"file":"v2-…","width":…,"height":…}. */
function readPhoto(v: FormDataEntryValue | null) {
  try {
    const p = JSON.parse(String(v)) as { file?: unknown; width?: unknown; height?: unknown };
    const size = (n: unknown) => (Number.isInteger(n) && (n as number) >= 0 && (n as number) < 20000 ? (n as number) : 0);
    return isPhotoBase(p.file) ? { file: p.file, width: size(p.width), height: size(p.height) } : null;
  } catch {
    return null;
  }
}

export async function saveCar(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }

  const id = String(form.get("id") || "") || undefined;
  if (!can(user.perms, "cars", id ? "edit" : "create")) return { error: NO_PERMISSION };
  const parsed = carSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: "Please fix the highlighted fields.", fieldErrors: e.fieldErrors };
  }
  const d = parsed.data;
  if (d.oldPrice !== null && d.oldPrice <= d.price) {
    return { error: "Please fix the highlighted fields.", fieldErrors: { oldPrice: "Old price must be higher than the selling price (or leave it empty)." } };
  }

  const prisma = await db();
  const existing = id ? await prisma.car.findUnique({ where: { id }, include: { images: true } }) : null;
  if (id && !existing) return { error: "Car not found (it may have been deleted)." };

  const remove = new Set(String(form.get("removeImages") || "").split(",").filter(Boolean));
  const keepCount = (existing?.images.length ?? 0) - [...remove].filter((r) => existing?.images.some((i) => i.id === r)).length;
  const photoCount = Number(form.get("photoCount") || "0");
  if (keepCount + photoCount > MAX_IMAGES) return { error: `Maximum ${MAX_IMAGES} photos per car.` };

  const uploaded: { file: string; width: number; height: number }[] = [];
  for (let i = 0; i < photoCount; i++) {
    const photo = readPhoto(form.get(`photo_${i}`));
    if (!photo) {
      await Promise.all(uploaded.map((u) => deleteImageFiles(u.file)));
      return { error: `Photo ${i + 1} did not upload. Remove it and add it again (JPG or PNG works best).` };
    }
    uploaded.push(photo);
  }

  const slug = await uniqueSlug(slugify(`${d.year ?? ""} ${d.brand} ${d.model} ${d.variant ?? ""}`), id);
  const data = {
    ...d,
    bodyType: d.bodyType ?? null,
    variant: d.variant ?? null,
    color: d.color ?? null,
    regState: d.regState ?? null,
    insurance: d.insurance ?? null,
    description: d.description ?? null,
    features: d.features ?? null,
    slug,
    soldAt: d.status === "SOLD" ? existing?.soldAt ?? new Date() : null,
  };

  // One batch, one database transaction on the API (interactive transactions cannot cross HTTP).
  const carId = id ?? `c${randomHex(12)}`;
  const tokens = String(form.get("imageOrder") || "").split(",").filter(Boolean);
  const imageOps = [];
  const usedNew = new Set<number>();
  let pos = 0;
  // Exact order from the client: tokens "old:<id>" | "new:<index>"
  for (const t of tokens) {
    const [kind, ref] = t.split(":");
    if (kind === "old" && ref && !remove.has(ref)) {
      imageOps.push(prisma.carImage.updateMany({ where: { id: ref, carId }, data: { position: pos++ } }));
    } else if (kind === "new") {
      const i = Number(ref);
      if (uploaded[i] && !usedNew.has(i)) {
        usedNew.add(i);
        imageOps.push(prisma.carImage.create({ data: { carId, ...uploaded[i], position: pos++ } }));
      }
    }
  }
  // any uploads not referenced (shouldn't happen) are appended
  for (const [i, u] of uploaded.entries()) if (!usedNew.has(i)) imageOps.push(prisma.carImage.create({ data: { carId, ...u, position: pos++ } }));
  try {
    await prisma.$transaction([
      id ? prisma.car.update({ where: { id }, data }) : prisma.car.create({ data: { ...data, id: carId } }),
      ...(remove.size ? [prisma.carImage.deleteMany({ where: { carId, id: { in: [...remove] } } })] : []),
      ...imageOps,
    ]);
  } catch (err) {
    console.error(err);
    await Promise.all(uploaded.map((u) => deleteImageFiles(u.file)));
    return { error: "Could not save the car. Please try again." };
  }

  // The car is saved now: the steps below must not turn that into an error for the person.
  revalidateTag("cars");
  await audit(user, id ? "car.update" : "car.create", `${carTitle(d)} (${carId})`);
  // Delete removed photos from Cloudinary after the database commit
  const removed = existing?.images.filter((i) => remove.has(i.id)) ?? [];
  await Promise.all(removed.map((i) => deleteImageFiles(i.file))).catch((err) => console.error("photo cleanup", err));
  const matched = await matchRequirementsForCar(carId).catch((err) => {
    console.error("requirement match", err);
    return 0;
  });
  const note = matched ? ` ${matched} customer requirement${matched > 1 ? "s" : ""} matched and marked done.` : "";
  return { ok: true, id: carId, message: (id ? "Car updated — changes are live." : "Car added — it is now live on the website.") + note };
}

export async function setCarStatus(id: string, status: string) {
  const user = await assertCan("cars", "edit");
  const prisma = await db();
  if (!(CAR_STATUSES as readonly string[]).includes(status)) throw new Error("Bad status");
  await prisma.car.update({ where: { id }, data: { status, soldAt: status === "SOLD" ? new Date() : null } });
  revalidateTag("cars");
  await audit(user, "car.status", `${id} → ${status}`);
  await matchRequirementsForCar(id);
}

export async function toggleFeatured(id: string) {
  const user = await assertCan("cars", "edit");
  const prisma = await db();
  const car = await prisma.car.findUniqueOrThrow({ where: { id }, select: { featured: true } });
  await prisma.car.update({ where: { id }, data: { featured: !car.featured } });
  revalidateTag("cars");
  await audit(user, "car.featured", id);
}

export async function deleteCar(id: string) {
  return deleteOrRequest("cars", id);
}

/* ───────────── LEADS ───────────── */

export async function updateLead(id: string, data: { status?: string; notes?: string }) {
  const user = await assertCan("leads", "edit");
  await assertInScope(user, "leads", id);
  const prisma = await db();
  const patch: { status?: string; notes?: string } = {};
  if (data.status) {
    if (!(LEAD_STATUSES as readonly string[]).includes(data.status)) throw new Error("Bad status");
    patch.status = data.status;
  }
  if (typeof data.notes === "string") patch.notes = data.notes.slice(0, 2000);
  await prisma.enquiry.update({ where: { id }, data: patch });
  await audit(user, "lead.update", `${id} ${patch.status ?? ""}`.trim());
}

export async function deleteLead(id: string) {
  return deleteOrRequest("leads", id);
}

/** Give an enquiry to a team member (null = nobody). Needs enquiry edit access over all enquiries. */
export async function assignLead(id: string, userId: string | null) {
  const user = await assertCan("leads", "edit");
  if (ownOnly(user, "leads")) throw new Error("FORBIDDEN");
  const prisma = await db();
  let name = "nobody";
  if (userId) {
    const to = await prisma.user.findFirst({ where: { id: String(userId), active: true }, select: { id: true, name: true } });
    if (!to) throw new Error("FORBIDDEN");
    name = to.name;
  }
  await prisma.enquiry.update({ where: { id: String(id) }, data: { assignedToId: userId ? String(userId) : null } });
  await audit(user, "lead.assign", `${id} → ${name}`);
  return { ok: true };
}

/* ───────────── SETTINGS ───────────── */

export async function saveSettings(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  if (!can(user.perms, "settings", "edit")) return { error: NO_PERMISSION };
  const parsed = settingsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: e.message, fieldErrors: e.fieldErrors };
  }
  const prisma = await db();
  await prisma.$transaction(
    SETTING_KEYS.map((key) =>
      prisma.setting.upsert({ where: { key }, update: { value: parsed.data[key] }, create: { key, value: parsed.data[key] } })
    )
  );
  revalidateTag("settings");
  await audit(user, "settings.update");
  return { ok: true, message: "Settings saved — the website is updated." };
}

/* ───────────── USERS ───────────── */

const newUserSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(60),
  email: z.string().trim().toLowerCase().email("Invalid email").max(120),
  role: z.enum(["ADMIN", "EDITOR"]),
  preset: z.coerce.number().int().min(0).max(PRESETS.length - 1).optional().catch(undefined),
  password: passwordSchema,
});

export async function createUser(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let me;
  try {
    me = await assertUser("ADMIN");
  } catch {
    return { error: "Only admins can add users." };
  }
  const parsed = newUserSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: e.message, fieldErrors: e.fieldErrors };
  }
  const { password, preset, ...rest } = parsed.data;
  const prisma = await db();
  if (await prisma.user.findUnique({ where: { email: rest.email } })) return { error: "A user with this email already exists." };
  const permissions = rest.role === "EDITOR" && preset !== undefined ? JSON.stringify(PRESETS[preset].perms) : null;
  await prisma.user.create({ data: { ...rest, permissions, passwordHash: await bcrypt.hash(password, 12) } });
  await audit(me, "user.create", `${rest.email} (${rest.role})`);
  return { ok: true, message: `User ${rest.email} created.` };
}

export async function updateUser(id: string, patch: { role?: "ADMIN" | "EDITOR"; active?: boolean }) {
  const me = await assertUser("ADMIN");
  if (id === me.id) throw new Error("You cannot change your own role or status.");
  const prisma = await db();
  const data: { role?: string; active?: boolean; tokenVersion?: { increment: number } } = {};
  if (patch.role === "ADMIN" || patch.role === "EDITOR") data.role = patch.role;
  if (typeof patch.active === "boolean") {
    data.active = patch.active;
    data.tokenVersion = { increment: 1 }; // revoke sessions immediately
  }
  await prisma.user.update({ where: { id }, data });
  await audit(me, "user.update", `${id} ${JSON.stringify(patch)}`);
}

/** Which sections a staff member can open and what they can do there (takes effect on their next click). */
export async function updatePermissions(id: string, perms: unknown) {
  const me = await assertUser("ADMIN");
  const prisma = await db();
  const u = await prisma.user.findUnique({ where: { id }, select: { email: true } });
  if (!u) throw new Error("User not found");
  await prisma.user.update({ where: { id }, data: { permissions: JSON.stringify(sanitizePermissions(perms)) } });
  await audit(me, "user.permissions", u.email);
  return { ok: true };
}

export async function changePassword(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let me;
  try {
    me = await assertUser();
  } catch {
    return { error: "Session expired." };
  }
  const current = String(form.get("current") || "");
  const next = passwordSchema.safeParse(String(form.get("next") || ""));
  if (!next.success) return { error: next.error.issues[0].message };
  if (form.get("next") !== form.get("confirm")) return { error: "New passwords do not match." };
  const prisma = await db();
  const u = await prisma.user.findUniqueOrThrow({ where: { id: me.id } });
  if (!(await bcrypt.compare(current, u.passwordHash))) return { error: "Current password is incorrect." };
  const updated = await prisma.user.update({
    where: { id: me.id },
    data: { passwordHash: await bcrypt.hash(next.data, 12), tokenVersion: { increment: 1 } },
  });
  await createSession(updated); // keep this device signed in, sign out all others
  await audit(me, "user.password");
  return { ok: true, message: "Password changed. Other devices have been signed out." };
}

/* ───────────── MONITORING ───────────── */

export async function clearErrors() {
  const me = await assertUser("ADMIN");
  const prisma = await db();
  await prisma.errorLog.deleteMany({});
  await audit(me, "errors.clear");
}

/* ───────────── REQUIREMENTS ───────────── */

const phone10 = (v: unknown) => {
  const d = String(v ?? "").replace(/\D/g, "").slice(-10);
  return d.length === 10 ? d : null;
};
const optText = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);
const optInt = (min: number, max: number) =>
  z.string().trim().optional().transform((v, ctx) => {
    if (!v) return null;
    const n = Number(v.replace(/[,\s]/g, ""));
    if (!Number.isInteger(n) || n < min || n > max) {
      ctx.addIssue({ code: "custom", message: "Enter a valid number" });
      return z.NEVER;
    }
    return n;
  });

const requirementSchema = z.object({
  customerName: z.string().trim().min(2, "Enter the customer's name").max(80),
  phone: z.string().optional().transform((v, ctx) => {
    if (!v?.trim()) return null;
    const p = phone10(v);
    if (!p) ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number" });
    return p;
  }),
  brand: z.string().trim().min(2, "Enter the brand").max(40),
  model: z.string().trim().min(1, "Enter the model").max(60),
  variant: optText(60),
  budgetMax: optInt(10000, 100_000_000),
  yearMin: optInt(1980, 2100),
  fuel: optText(20),
  transmission: optText(20),
  notes: optText(1000),
});

export async function createRequirement(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  if (!can(user.perms, "requirements", "create")) return { error: NO_PERMISSION };
  const parsed = requirementSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: firstError(parsed.error).fieldErrors };
  const prisma = await db();
  const req = await prisma.requirement.create({ data: { ...parsed.data, createdById: user.id } });
  await audit(user, "requirement.create", `${req.brand} ${req.model} for ${req.customerName}`);
  const car = await matchCarForRequirement(req.id);
  return {
    ok: true,
    id: req.id,
    message: car
      ? `Saved — ${carTitle(car)} is already in stock, so it was matched and marked done.`
      : "Requirement saved. It will be marked done automatically when a matching car is added.",
  };
}

const REQ_STATUSES = ["OPEN", "FULFILLED", "CANCELLED"] as const;

export async function setRequirementStatus(id: string, status: string) {
  const user = await assertCan("requirements", "edit");
  await assertInScope(user, "requirements", id);
  const prisma = await db();
  if (!(REQ_STATUSES as readonly string[]).includes(status)) throw new Error("Bad status");
  await prisma.requirement.update({
    where: { id },
    data:
      status === "FULFILLED"
        ? { status, fulfilledAt: new Date(), autoMatched: false }
        : { status, fulfilledAt: null, autoMatched: false, matchedCarId: null },
  });
  await audit(user, "requirement.status", `${id} → ${status}`);
}

export async function deleteRequirement(id: string) {
  return deleteOrRequest("requirements", id);
}

/* ───────────── FOLLOW-UPS ───────────── */

const followUpSchema = z.object({
  name: z.string().trim().min(2, "Enter the client's name").max(80),
  phone: z.string().transform((v, ctx) => {
    const p = phone10(v);
    if (!p) ctx.addIssue({ code: "custom", message: "Enter a 10-digit mobile number" });
    return p ?? "";
  }),
  topic: optText(120),
  notes: optText(1000),
  dueAt: z.string().transform((v, ctx) => {
    const d = new Date(v);
    if (!v || Number.isNaN(d.getTime())) ctx.addIssue({ code: "custom", message: "Pick a date and time" });
    return d;
  }),
  enquiryId: z.string().regex(/^[a-z0-9]{10,40}$/i).optional().or(z.literal("")).transform((v) => v || null),
});

export async function createFollowUp(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  if (!can(user.perms, "followUps", "create")) return { error: NO_PERMISSION };
  const parsed = followUpSchema.safeParse(Object.fromEntries(form.entries()));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: firstError(parsed.error).fieldErrors };
  const { enquiryId, ...rest } = parsed.data;
  const prisma = await db();
  const linked = enquiryId ? await prisma.enquiry.findUnique({ where: { id: enquiryId }, select: { id: true } }) : null;
  const f = await prisma.followUp.create({ data: { ...rest, enquiryId: linked?.id ?? null, createdById: user.id } });
  await audit(user, "followup.create", `${f.name} ${f.dueAt.toISOString()}`);
  return { ok: true, id: f.id, message: "Follow-up scheduled." };
}

/** Mark done; optionally log what happened and schedule the next call. */
export async function completeFollowUp(id: string, opts: { notes?: string; nextDueAt?: string } = {}) {
  const user = await assertCan("followUps", "edit");
  await assertInScope(user, "followUps", id);
  const prisma = await db();
  const f = await prisma.followUp.findUniqueOrThrow({ where: { id } });
  const notes = opts.notes?.trim().slice(0, 1000);
  await prisma.followUp.update({
    where: { id },
    data: { status: "DONE", doneAt: new Date(), ...(notes ? { notes: [f.notes, notes].filter(Boolean).join("\n") } : {}) },
  });
  const next = opts.nextDueAt ? new Date(opts.nextDueAt) : null;
  if (next && !Number.isNaN(next.getTime())) {
    await prisma.followUp.create({
      data: { name: f.name, phone: f.phone, topic: f.topic, enquiryId: f.enquiryId, createdById: f.createdById ?? user.id, dueAt: next, notes: notes ? `Last call: ${notes}` : null },
    });
  }
  await audit(user, "followup.done", id);
}

export async function rescheduleFollowUp(id: string, dueAt: string) {
  const user = await assertCan("followUps", "edit");
  await assertInScope(user, "followUps", id);
  const prisma = await db();
  const d = new Date(dueAt);
  if (Number.isNaN(d.getTime())) throw new Error("Bad date");
  await prisma.followUp.update({ where: { id }, data: { dueAt: d, status: "PENDING", doneAt: null } });
  await audit(user, "followup.reschedule", id);
}

export async function deleteFollowUp(id: string) {
  return deleteOrRequest("followUps", id);
}

/* ───────────── PLACEMENT ───────────── */

const idList = z.array(z.string().regex(/^[a-z0-9]{10,40}$/i)).max(300);

/** Featured slider = exactly `ids`, in this order. `removed` cars stop being featured. */
export async function saveFeaturedOrder(ids: string[], removed: string[] = []) {
  const user = await assertCan("placement", "edit");
  const prisma = await db();
  const list = idList.parse(ids);
  const drop = idList.parse(removed).filter((id) => !list.includes(id));
  await prisma.$transaction([
    prisma.car.updateMany({ where: { featuredRank: { not: null } }, data: { featuredRank: null } }),
    prisma.car.updateMany({ where: { id: { in: drop } }, data: { featured: false } }),
    ...list.map((id, i) => prisma.car.update({ where: { id }, data: { featured: true, featuredRank: i } })),
  ]);
  revalidateTag("cars");
  await audit(user, "placement.featured", `${list.length} cars`);
}

/** Cars pinned to the top of Buy Cars ("Recommended" sort), in this order. */
export async function savePinnedOrder(ids: string[]) {
  const user = await assertCan("placement", "edit");
  const prisma = await db();
  const list = idList.parse(ids);
  await prisma.$transaction([
    prisma.car.updateMany({ where: { pinRank: { not: null } }, data: { pinRank: null } }),
    ...list.map((id, i) => prisma.car.update({ where: { id }, data: { pinRank: i } })),
  ]);
  revalidateTag("cars");
  await audit(user, "placement.pinned", `${list.length} cars`);
}

const rotationSchema = z.object({
  enabled: z.preprocess((v) => v === "on", z.boolean()),
  days: z.coerce.number({ invalid_type_error: "Enter a number of days" }).int().min(7, "At least 7 days").max(365, "At most 365 days"),
  slots: z.coerce.number({ invalid_type_error: "Enter how many cars" }).int().min(1, "At least 1 car").max(12, "At most 12 cars"),
});

export async function saveRotation(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  if (!can(user.perms, "placement", "edit")) return { error: NO_PERMISSION };
  const parsed = rotationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: e.message, fieldErrors: e.fieldErrors };
  }
  const v = { [ROTATION_KEYS.enabled]: parsed.data.enabled ? "1" : "0", [ROTATION_KEYS.days]: String(parsed.data.days), [ROTATION_KEYS.slots]: String(parsed.data.slots) };
  const prisma = await db();
  await prisma.$transaction(Object.entries(v).map(([key, value]) => prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } })));
  revalidateTag("cars");
  revalidateTag("settings");
  await audit(user, "placement.rotation", JSON.stringify(parsed.data));
  return { ok: true, message: parsed.data.enabled ? "Saved — older cars will take turns at the top every Monday." : "Saved — weekly rotation is off." };
}

/* ───────────── ADS ───────────── */

const istDate = (end: boolean) =>
  z.string().optional().transform((v, ctx) => {
    if (!v) return null;
    const d = new Date(`${v}T${end ? "23:59:59" : "00:00:00"}+05:30`);
    if (Number.isNaN(d.getTime())) {
      ctx.addIssue({ code: "custom", message: "Pick a valid date" });
      return z.NEVER;
    }
    return d;
  });

const adSchema = z.object({
  title: z.string().trim().min(2, "Enter a headline").max(80),
  subtitle: optText(140),
  cta: optText(30),
  href: optText(500).refine((v) => !v || isSafeAdHref(v), "Link must start with / (this website) or https://"),
  placement: z.enum(AD_PLACEMENTS.map((p) => p.value) as [string, ...string[]], { errorMap: () => ({ message: "Choose where to show it" }) }),
  carId: z.string().regex(/^[a-z0-9]{10,40}$/i).optional().or(z.literal("")).transform((v) => v || null),
  startsAt: istDate(false),
  endsAt: istDate(true),
  active: z.preprocess((v) => v === "on", z.boolean()),
});

export async function saveAd(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }
  const id = String(form.get("id") || "") || undefined;
  if (!can(user.perms, "ads", id ? "edit" : "create")) return { error: NO_PERMISSION };
  const parsed = adSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: firstError(parsed.error).fieldErrors };
  const d = parsed.data;
  if (d.startsAt && d.endsAt && d.endsAt < d.startsAt) return { error: "Please fix the highlighted fields.", fieldErrors: { endsAt: "End date is before the start date" } };

  const prisma = await db();
  const existing = id ? await prisma.ad.findUnique({ where: { id } }) : null;
  if (id && !existing) return { error: "Ad not found (it may have been deleted)." };
  if (d.carId && !(await prisma.car.findUnique({ where: { id: d.carId }, select: { id: true } }))) d.carId = null;

  const removeImage = form.get("removeImage") === "1";
  let image = removeImage ? null : existing?.image ?? null;
  let uploaded: string | null = null;
  if (form.get("ad_photo")) {
    const photo = readPhoto(form.get("ad_photo"));
    if (!photo) return { error: "The banner image did not upload. Please choose it again." };
    uploaded = image = photo.file;
  }
  if (!image && !d.carId) {
    if (uploaded) await deleteImageFiles(uploaded);
    return { error: "Please fix the highlighted fields.", fieldErrors: { image: "Upload a banner image or choose a car to promote" } };
  }

  const data = { ...d, image };
  let ad;
  try {
    ad = id
      ? await prisma.ad.update({ where: { id }, data })
      : await prisma.ad.create({ data: { ...data, position: await prisma.ad.count({ where: { placement: d.placement } }) } });
  } catch (err) {
    console.error(err);
    if (uploaded) await deleteImageFiles(uploaded);
    return { error: "Could not save the ad. Please try again." };
  }
  if (existing?.image && existing.image !== image) await deleteImageFiles(existing.image);
  revalidateTag("ads");
  await audit(user, id ? "ad.update" : "ad.create", `${ad.title} (${ad.id})`);
  return { ok: true, id: ad.id, message: id ? "Ad updated — changes are live." : "Ad created." };
}

export async function toggleAd(id: string) {
  const user = await assertCan("ads", "edit");
  const prisma = await db();
  const ad = await prisma.ad.findUniqueOrThrow({ where: { id }, select: { active: true } });
  await prisma.ad.update({ where: { id }, data: { active: !ad.active } });
  revalidateTag("ads");
  await audit(user, "ad.toggle", id);
}

/** Swaps the ad with its neighbour in the same placement. */
export async function moveAd(id: string, dir: -1 | 1) {
  const user = await assertCan("ads", "edit");
  const prisma = await db();
  const ad = await prisma.ad.findUniqueOrThrow({ where: { id } });
  const list = await prisma.ad.findMany({ where: { placement: ad.placement }, orderBy: [{ position: "asc" }, { createdAt: "desc" }], select: { id: true } });
  const i = list.findIndex((a) => a.id === id);
  const j = i + dir;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await prisma.$transaction(list.map((a, pos) => prisma.ad.update({ where: { id: a.id }, data: { position: pos } })));
  revalidateTag("ads");
  await audit(user, "ad.move", id);
}

export async function deleteAd(id: string) {
  return deleteOrRequest("ads", id);
}

/* ───────────── DELETES & APPROVALS ───────────── */

type DeleteSection = "cars" | "ads" | "leads" | "requirements" | "followUps";
export type DeleteResult = { ok: true; pending?: boolean; message?: string };

/** label: what the item is called (null = already gone). run: the actual delete. */
const DELETERS: Record<DeleteSection, { label: (id: string) => Promise<string | null>; run: (id: string, actor: SessionUser, note: string) => Promise<void> }> = {
  cars: {
    label: async (id) => {
      const c = await (await db()).car.findUnique({ where: { id }, select: { year: true, brand: true, model: true, variant: true } });
      return c ? carTitle(c) : null;
    },
    run: async (id, actor, note) => {
      const prisma = await db();
      const car = await prisma.car.findUnique({ where: { id }, include: { images: true } });
      if (!car) return;
      await prisma.car.delete({ where: { id } });
      await Promise.all(car.images.map((i) => deleteImageFiles(i.file)));
      revalidateTag("cars");
      await audit(actor, "car.delete", carTitle(car) + note);
    },
  },
  ads: {
    label: async (id) => (await (await db()).ad.findUnique({ where: { id }, select: { title: true } }))?.title ?? null,
    run: async (id, actor, note) => {
      const prisma = await db();
      const ad = await prisma.ad.findUnique({ where: { id } });
      if (!ad) return;
      await prisma.ad.delete({ where: { id } });
      if (ad.image) await deleteImageFiles(ad.image);
      revalidateTag("ads");
      await audit(actor, "ad.delete", ad.title + note);
    },
  },
  leads: {
    label: async (id) => {
      const l = await (await db()).enquiry.findUnique({ where: { id }, select: { name: true, phone: true, carLabel: true } });
      return l ? [l.name, l.phone, l.carLabel].filter(Boolean).join(" · ") : null;
    },
    run: async (id, actor, note) => {
      const { count } = await (await db()).enquiry.deleteMany({ where: { id } });
      if (count) await audit(actor, "lead.delete", id + note);
    },
  },
  requirements: {
    label: async (id) => {
      const r = await (await db()).requirement.findUnique({ where: { id }, select: { brand: true, model: true, customerName: true } });
      return r ? `${r.brand} ${r.model} for ${r.customerName}` : null;
    },
    run: async (id, actor, note) => {
      const { count } = await (await db()).requirement.deleteMany({ where: { id } });
      if (count) await audit(actor, "requirement.delete", id + note);
    },
  },
  followUps: {
    label: async (id) => {
      const f = await (await db()).followUp.findUnique({ where: { id }, select: { name: true, phone: true, topic: true } });
      return f ? [f.name, f.phone, f.topic].filter(Boolean).join(" · ") : null;
    },
    run: async (id, actor, note) => {
      const { count } = await (await db()).followUp.deleteMany({ where: { id } });
      if (count) await audit(actor, "followup.delete", id + note);
    },
  },
};

/** Deletes at once, or (when this staff member's deletes need approval) files a request for an admin. */
async function deleteOrRequest(section: DeleteSection, id: string): Promise<DeleteResult> {
  const user = await assertCan(section, "delete");
  if (isScoped(section)) await assertInScope(user, section, String(id));
  if (!user.perms[section].approval) {
    await DELETERS[section].run(String(id), user, "");
    return { ok: true };
  }
  const label = await DELETERS[section].label(String(id));
  if (!label) return { ok: true, message: "It was already deleted." };
  const prisma = await db();
  const waiting = await prisma.approvalRequest.findFirst({ where: { section, targetId: String(id), status: "PENDING" }, select: { id: true } });
  if (waiting) return { ok: true, pending: true, message: "A delete request for this is already waiting for an admin." };
  await prisma.approvalRequest.create({
    data: { section, targetId: String(id), label: label.slice(0, 200), requestedById: user.id, requestedByName: user.name, requestedByEmail: user.email },
  });
  await audit(user, "approval.request", `${sectionLabel(section)}: ${label}`);
  return { ok: true, pending: true, message: "Delete request sent. It will be deleted when an admin or manager approves it (Approvals page)." };
}

/** Admins, and staff with Approve on that section: approve (the delete happens now) or reject someone else's delete request. */
export async function decideApproval(id: string, approve: boolean): Promise<DeleteResult> {
  const me = await assertUser();
  const prisma = await db();
  const r = await prisma.approvalRequest.findUnique({ where: { id: String(id) } });
  if (!r) throw new Error("Request not found");
  if (me.role !== "ADMIN") {
    // Not their section, or their own request: an approver must be someone else.
    if (!(r.section in me.perms) || !can(me.perms, r.section as DeleteSection, "approve") || r.requestedById === me.id) throw new Error("FORBIDDEN");
    if (isScoped(r.section)) await assertInScope(me, r.section, r.targetId);
  }
  const decided = { status: approve ? "APPROVED" : "REJECTED", decidedByEmail: me.email, decidedAt: new Date() };
  // Claim it first, so two admins clicking at once cannot both act on it.
  const { count } = await prisma.approvalRequest.updateMany({ where: { id: r.id, status: "PENDING" }, data: decided });
  if (!count) return { ok: true, message: "This request was already handled." };
  if (approve) {
    const deleter = DELETERS[r.section as DeleteSection];
    try {
      if (deleter && (await deleter.label(r.targetId))) await deleter.run(r.targetId, me, ` (requested by ${r.requestedByEmail})`);
    } catch (err) {
      await prisma.approvalRequest.update({ where: { id: r.id }, data: { status: "PENDING", decidedByEmail: null, decidedAt: null } });
      throw err;
    }
    await prisma.approvalRequest.updateMany({ where: { section: r.section, targetId: r.targetId, status: "PENDING" }, data: decided });
  }
  await audit(me, approve ? "approval.approve" : "approval.reject", `${sectionLabel(r.section)}: ${r.label} (requested by ${r.requestedByEmail})`);
  return { ok: true };
}
