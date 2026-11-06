"use server";

import bcrypt from "bcryptjs";
import { revalidateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { assertUser, audit, createSession, destroySession, getSessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { clientIp, hashIp } from "@/lib/request";
import { carSchema, firstError, passwordSchema, settingsSchema } from "@/lib/validation";
import { carTitle, slugify } from "@/lib/format";
import { deleteImageFiles, processUpload } from "@/lib/images";
import { LEAD_STATUSES, CAR_STATUSES } from "@/lib/constants";
import { SETTING_KEYS } from "@/lib/site";

export type ActionResult = { ok?: boolean; error?: string; fieldErrors?: Record<string, string>; id?: string; message?: string } | null;

// Precomputed hash so timing is similar whether or not the email exists
let dummyHash: string | null = null;
const getDummyHash = async () => (dummyHash ??= await bcrypt.hash("timing-equaliser-not-a-password", 12));

/* ───────────── AUTH ───────────── */

export async function login(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  const email = String(form.get("email") || "").toLowerCase().trim().slice(0, 120);
  const password = String(form.get("password") || "").slice(0, 200);
  const ip = hashIp(await clientIp());

  const byIp = rateLimit(`login-ip:${ip}`, 10, 15 * 60 * 1000);
  const byEmail = rateLimit(`login-email:${email}`, 5, 15 * 60 * 1000);
  if (!byIp.ok || !byEmail.ok) {
    return { error: `Too many attempts. Try again in ${Math.ceil(Math.max(byIp.retryAfter, byEmail.retryAfter) / 60)} minutes.` };
  }

  const user = email ? await prisma.user.findUnique({ where: { email } }) : null;
  const valid = await bcrypt.compare(password, user?.passwordHash || (await getDummyHash()));
  if (!user || !valid || !user.active) {
    await audit(null, "login.failed", email);
    return { error: "Invalid email or password." };
  }
  await prisma.user.update({ where: { id: user.id }, data: { lastLoginAt: new Date() } });
  await createSession(user);
  await audit({ id: user.id, email: user.email, name: user.name, role: user.role as "ADMIN" }, "login.success");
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
  let slug = base || "car";
  for (let i = 2; i < 100; i++) {
    const hit = await prisma.car.findUnique({ where: { slug }, select: { id: true } });
    if (!hit || hit.id === excludeId) return slug;
    slug = `${base}-${i}`;
  }
  return `${base}-${Date.now().toString(36)}`;
}

const MAX_IMAGES = 30;

export async function saveCar(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser();
  } catch {
    return { error: "Your session has expired. Please sign in again." };
  }

  const id = String(form.get("id") || "") || undefined;
  const parsed = carSchema.safeParse(Object.fromEntries([...form.entries()].filter(([, v]) => typeof v === "string")));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: "Please fix the highlighted fields.", fieldErrors: e.fieldErrors };
  }
  const d = parsed.data;

  const existing = id ? await prisma.car.findUnique({ where: { id }, include: { images: true } }) : null;
  if (id && !existing) return { error: "Car not found (it may have been deleted)." };

  const remove = new Set(String(form.get("removeImages") || "").split(",").filter(Boolean));
  const keepCount = (existing?.images.length ?? 0) - [...remove].filter((r) => existing?.images.some((i) => i.id === r)).length;
  const files = form.getAll("photos").filter((f): f is File => f instanceof File && f.size > 0);
  if (keepCount + files.length > MAX_IMAGES) return { error: `Maximum ${MAX_IMAGES} photos per car.` };

  // Process uploads first (fail early, before touching the DB)
  const uploaded: { file: string; width: number; height: number }[] = [];
  try {
    for (const f of files) uploaded.push(await processUpload(f));
  } catch (err) {
    await Promise.all(uploaded.map((u) => deleteImageFiles(u.file)));
    return { error: err instanceof Error ? err.message : "Image upload failed." };
  }

  const slug = await uniqueSlug(slugify(`${d.year} ${d.brand} ${d.model} ${d.variant ?? ""}`), id);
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

  let carId = id;
  try {
    await prisma.$transaction(async (tx) => {
      const car = id ? await tx.car.update({ where: { id }, data }) : await tx.car.create({ data });
      carId = car.id;
      if (remove.size) await tx.carImage.deleteMany({ where: { carId: car.id, id: { in: [...remove] } } });
      // Apply exact order from the client: tokens "old:<id>" | "new:<index>"
      const tokens = String(form.get("imageOrder") || "").split(",").filter(Boolean);
      const usedNew = new Set<number>();
      let pos = 0;
      for (const t of tokens) {
        const [kind, ref] = t.split(":");
        if (kind === "old" && ref && !remove.has(ref)) {
          await tx.carImage.updateMany({ where: { id: ref, carId: car.id }, data: { position: pos++ } });
        } else if (kind === "new") {
          const i = Number(ref);
          if (uploaded[i] && !usedNew.has(i)) {
            usedNew.add(i);
            await tx.carImage.create({ data: { carId: car.id, ...uploaded[i], position: pos++ } });
          }
        }
      }
      // any uploads not referenced (shouldn't happen) are appended
      for (const [i, u] of uploaded.entries()) if (!usedNew.has(i)) await tx.carImage.create({ data: { carId: car.id, ...u, position: pos++ } });
    });
  } catch (err) {
    console.error(err);
    await Promise.all(uploaded.map((u) => deleteImageFiles(u.file)));
    return { error: "Could not save the car. Please try again." };
  }

  // Delete removed files from disk after DB commit
  const removed = existing?.images.filter((i) => remove.has(i.id)) ?? [];
  await Promise.all(removed.map((i) => deleteImageFiles(i.file)));

  revalidateTag("cars");
  await audit(user, id ? "car.update" : "car.create", `${carTitle(d)} (${carId})`);
  return { ok: true, id: carId, message: id ? "Car updated — changes are live." : "Car added — it is now live on the website." };
}

export async function setCarStatus(id: string, status: string) {
  const user = await assertUser();
  if (!(CAR_STATUSES as readonly string[]).includes(status)) throw new Error("Bad status");
  await prisma.car.update({ where: { id }, data: { status, soldAt: status === "SOLD" ? new Date() : null } });
  revalidateTag("cars");
  await audit(user, "car.status", `${id} → ${status}`);
}

export async function toggleFeatured(id: string) {
  const user = await assertUser();
  const car = await prisma.car.findUniqueOrThrow({ where: { id }, select: { featured: true } });
  await prisma.car.update({ where: { id }, data: { featured: !car.featured } });
  revalidateTag("cars");
  await audit(user, "car.featured", id);
}

export async function deleteCar(id: string) {
  const user = await assertUser("ADMIN");
  const car = await prisma.car.findUnique({ where: { id }, include: { images: true } });
  if (!car) return;
  await prisma.car.delete({ where: { id } });
  await Promise.all(car.images.map((i) => deleteImageFiles(i.file)));
  revalidateTag("cars");
  await audit(user, "car.delete", carTitle(car));
}

/* ───────────── LEADS ───────────── */

export async function updateLead(id: string, data: { status?: string; notes?: string }) {
  const user = await assertUser();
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
  const user = await assertUser("ADMIN");
  await prisma.enquiry.delete({ where: { id } });
  await audit(user, "lead.delete", id);
}

/* ───────────── SETTINGS ───────────── */

export async function saveSettings(_prev: ActionResult, form: FormData): Promise<ActionResult> {
  let user;
  try {
    user = await assertUser("ADMIN");
  } catch {
    return { error: "Only admins can change settings." };
  }
  const parsed = settingsSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) {
    const e = firstError(parsed.error);
    return { error: e.message, fieldErrors: e.fieldErrors };
  }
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
  const { password, ...rest } = parsed.data;
  if (await prisma.user.findUnique({ where: { email: rest.email } })) return { error: "A user with this email already exists." };
  await prisma.user.create({ data: { ...rest, passwordHash: await bcrypt.hash(password, 12) } });
  await audit(me, "user.create", `${rest.email} (${rest.role})`);
  return { ok: true, message: `User ${rest.email} created.` };
}

export async function updateUser(id: string, patch: { role?: "ADMIN" | "EDITOR"; active?: boolean }) {
  const me = await assertUser("ADMIN");
  if (id === me.id) throw new Error("You cannot change your own role or status.");
  const data: { role?: string; active?: boolean; tokenVersion?: { increment: number } } = {};
  if (patch.role === "ADMIN" || patch.role === "EDITOR") data.role = patch.role;
  if (typeof patch.active === "boolean") {
    data.active = patch.active;
    data.tokenVersion = { increment: 1 }; // revoke sessions immediately
  }
  await prisma.user.update({ where: { id }, data });
  await audit(me, "user.update", `${id} ${JSON.stringify(patch)}`);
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
  await prisma.errorLog.deleteMany({});
  await audit(me, "errors.clear");
}
