/* Staff permissions: which admin section a team member can open, and what they can do there.
   Shared by the API (enforces) and the admin pages (hides buttons). Admins always have everything. */

export type PermAction = "view" | "create" | "edit" | "delete";

export const SECTIONS = [
  { key: "dashboard", label: "Dashboard", hint: "Sales numbers, enquiry chart", actions: ["view"] },
  { key: "cars", label: "Cars", hint: "Stock: add, edit, status, featured, delete", actions: ["view", "create", "edit", "delete"] },
  { key: "placement", label: "Placement", hint: "Order of cars on the website", actions: ["view", "edit"] },
  { key: "ads", label: "Ads", hint: "Banners on the website", actions: ["view", "create", "edit", "delete"] },
  { key: "leads", label: "Enquiries", hint: "Customer enquiries, notes, CSV export", actions: ["view", "edit", "delete"] },
  { key: "requirements", label: "Requirements", hint: "Cars customers are asking for", actions: ["view", "create", "edit", "delete"] },
  { key: "followUps", label: "Follow-ups", hint: "Call reminders", actions: ["view", "create", "edit", "delete"] },
  { key: "settings", label: "Site settings", hint: "Phone, address, hours", actions: ["view", "edit"] },
  { key: "activity", label: "Errors & activity", hint: "Log of every admin action", actions: ["view"] },
] as const satisfies readonly { key: string; label: string; hint: string; actions: readonly PermAction[] }[];

export type Section = (typeof SECTIONS)[number]["key"];
/** `approval`: a delete is sent to an admin for approval instead of happening at once. */
export type SectionPerm = { view: boolean; create: boolean; edit: boolean; delete: boolean; approval: boolean };
export type Permissions = Record<Section, SectionPerm>;

export const ACTION_LABEL: Record<PermAction, string> = { view: "View", create: "Create", edit: "Edit", delete: "Delete" };

const none = (): SectionPerm => ({ view: false, create: false, edit: false, delete: false, approval: false });

function build(spec: Partial<Record<Section, Partial<SectionPerm>>>): Permissions {
  return sanitizePermissions(spec);
}

/** What staff could do before permissions existed: everything except settings, team, activity and deleting cars or enquiries. */
export const DEFAULT_STAFF = build({
  dashboard: { view: true },
  cars: { view: true, create: true, edit: true },
  placement: { view: true, edit: true },
  ads: { view: true, create: true, edit: true, delete: true },
  leads: { view: true, edit: true },
  requirements: { view: true, create: true, edit: true, delete: true },
  followUps: { view: true, create: true, edit: true, delete: true },
});

export const PRESETS: { label: string; perms: Permissions }[] = [
  { label: "Standard staff", perms: DEFAULT_STAFF },
  {
    label: "Sales (enquiries & follow-ups)",
    perms: build({
      cars: { view: true },
      leads: { view: true, edit: true },
      requirements: { view: true, create: true, edit: true },
      followUps: { view: true, create: true, edit: true, delete: true },
    }),
  },
  {
    label: "Everything, deletes need approval",
    perms: build(Object.fromEntries(SECTIONS.map((s) => [s.key, { view: true, create: true, edit: true, delete: true, approval: true }]))),
  },
  { label: "View only", perms: build(Object.fromEntries(SECTIONS.filter((s) => s.key !== "settings" && s.key !== "activity").map((s) => [s.key, { view: true }]))) },
  { label: "No access", perms: build({}) },
];

/** Keeps only actions a section has; create/edit/delete imply view; approval only with delete. */
export function sanitizePermissions(input: unknown): Permissions {
  const src = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const out = {} as Permissions;
  for (const s of SECTIONS) {
    const raw = src[s.key] && typeof src[s.key] === "object" ? (src[s.key] as Record<string, unknown>) : {};
    const p = none();
    for (const a of s.actions as readonly PermAction[]) p[a] = raw[a] === true;
    if (p.create || p.edit || p.delete) p.view = true;
    p.approval = p.delete && raw.approval === true;
    out[s.key] = p;
  }
  return out;
}

const ALL = build(Object.fromEntries(SECTIONS.map((s) => [s.key, { view: true, create: true, edit: true, delete: true }])));

/** Permissions of a user: admins get everything; staff get what is stored, or the standard set. */
export function resolvePermissions(role: string, stored: string | null | undefined): Permissions {
  if (role === "ADMIN") return ALL;
  if (!stored) return DEFAULT_STAFF;
  try {
    return sanitizePermissions(JSON.parse(stored));
  } catch {
    return DEFAULT_STAFF;
  }
}

export function can(perms: Permissions | undefined, section: Section, action: PermAction): boolean {
  return !!perms?.[section]?.[action];
}

/** For the admin pages: admins may do everything even if `perms` is missing (e.g. an older API). */
export function userCan(user: { role: string; perms?: Permissions } | null | undefined, section: Section, action: PermAction = "view"): boolean {
  return user?.role === "ADMIN" || can(user?.perms, section, action);
}

export function sectionLabel(section: string): string {
  return SECTIONS.find((s) => s.key === section)?.label ?? section;
}
