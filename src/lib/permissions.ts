/* Staff permissions: which admin section a team member can open, and what they can do there.
   Shared by the API (enforces) and the admin pages (hides buttons). Admins always have everything. */

export type PermAction = "view" | "create" | "edit" | "delete" | "export" | "approve";
/** all: every record in the section. own: only records assigned to them or that they added. */
export type Scope = "all" | "own";

export const SECTIONS = [
  { key: "dashboard", label: "Dashboard", hint: "Sales numbers, enquiry chart", actions: ["view"], scopeHint: null },
  { key: "cars", label: "Cars", hint: "Stock: add, edit, status, featured, delete", actions: ["view", "create", "edit", "delete", "export", "approve"], scopeHint: null },
  { key: "placement", label: "Placement", hint: "Order of cars on the website", actions: ["view", "edit"], scopeHint: null },
  { key: "ads", label: "Ads", hint: "Banners on the website", actions: ["view", "create", "edit", "delete", "approve"], scopeHint: null },
  { key: "leads", label: "Enquiries", hint: "Customer enquiries, notes, assigning", actions: ["view", "edit", "delete", "export", "approve"], scopeHint: "Own = enquiries assigned to them" },
  { key: "requirements", label: "Requirements", hint: "Cars customers are asking for", actions: ["view", "create", "edit", "delete", "approve"], scopeHint: "Own = ones they added" },
  { key: "followUps", label: "Follow-ups", hint: "Call reminders", actions: ["view", "create", "edit", "delete", "approve"], scopeHint: "Own = ones they added or for their enquiries" },
  { key: "settings", label: "Site settings", hint: "Phone, address, hours", actions: ["view", "edit"], scopeHint: null },
  { key: "activity", label: "Errors & activity", hint: "Log of every admin action", actions: ["view"], scopeHint: null },
] as const satisfies readonly { key: string; label: string; hint: string; actions: readonly PermAction[]; scopeHint: string | null }[];

export type Section = (typeof SECTIONS)[number]["key"];
/** Sections where "Data scope" (all / own) applies. */
export type ScopedSection = "leads" | "requirements" | "followUps";
export const SCOPED_SECTIONS: readonly ScopedSection[] = ["leads", "requirements", "followUps"];
export const isScoped = (s: string): s is ScopedSection => (SCOPED_SECTIONS as readonly string[]).includes(s);

/**
 * `approve`: may approve or reject other people's delete requests in this section.
 * `approval`: their own deletes go to an approver first instead of happening at once.
 */
export type SectionPerm = { view: boolean; create: boolean; edit: boolean; delete: boolean; export: boolean; approve: boolean; approval: boolean; scope: Scope };
export type Permissions = Record<Section, SectionPerm>;

export const ACTION_LABEL: Record<PermAction, string> = { view: "View", create: "Create", edit: "Edit", delete: "Delete", export: "Export", approve: "Approve" };
export const ALL_ACTIONS: PermAction[] = ["view", "create", "edit", "delete", "export", "approve"];

const none = (): SectionPerm => ({ view: false, create: false, edit: false, delete: false, export: false, approve: false, approval: false, scope: "all" });

function build(spec: Partial<Record<Section, Partial<SectionPerm>>>): Permissions {
  return sanitizePermissions(spec);
}

const sectionActions = (key: Section) => SECTIONS.find((s) => s.key === key)!.actions as readonly PermAction[];

/** One row of the editor's Quick buttons: nothing, only view, or every action with all records. */
export function quickPerm(key: Section, level: "none" | "view" | "full"): SectionPerm {
  const p = none();
  if (level === "none") return p;
  if (level === "view") return { ...p, view: true };
  for (const a of sectionActions(key)) p[a] = true;
  return p;
}

/** What staff could do before permissions existed: everything except settings, team, activity and deleting cars or enquiries. */
export const DEFAULT_STAFF = build({
  dashboard: { view: true },
  cars: { view: true, create: true, edit: true },
  placement: { view: true, edit: true },
  ads: { view: true, create: true, edit: true, delete: true },
  leads: { view: true, edit: true, export: true },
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
    label: "Sales, only their own customers",
    perms: build({
      cars: { view: true },
      leads: { view: true, edit: true, scope: "own" },
      requirements: { view: true, create: true, edit: true, scope: "own" },
      followUps: { view: true, create: true, edit: true, delete: true, scope: "own" },
    }),
  },
  { label: "Manager (everything, approves deletes)", perms: build(Object.fromEntries(SECTIONS.map((s) => [s.key, quickPerm(s.key, "full")]))) },
  {
    label: "Everything, deletes need approval",
    perms: build(Object.fromEntries(SECTIONS.map((s) => [s.key, { ...quickPerm(s.key, "full"), approve: false, approval: true }]))),
  },
  { label: "View only", perms: build(Object.fromEntries(SECTIONS.filter((s) => s.key !== "settings" && s.key !== "activity").map((s) => [s.key, { view: true }]))) },
  { label: "No access", perms: build({}) },
];

/**
 * Keeps only actions a section has; any action implies view; approval only with delete; scope only where it applies.
 * Access saved before Export existed keeps enquiry export with view (that was the old behaviour).
 */
export function sanitizePermissions(input: unknown): Permissions {
  const src = input && typeof input === "object" ? (input as Record<string, unknown>) : {};
  const out = {} as Permissions;
  for (const s of SECTIONS) {
    const raw = src[s.key] && typeof src[s.key] === "object" ? (src[s.key] as Record<string, unknown>) : {};
    const p = none();
    for (const a of s.actions as readonly PermAction[]) p[a] = raw[a] === true;
    if (s.key === "leads" && raw.export === undefined && raw.view === true) p.export = true;
    if (p.create || p.edit || p.delete || p.export || p.approve) p.view = true;
    p.approval = p.delete && raw.approval === true;
    p.scope = isScoped(s.key) && raw.scope === "own" ? "own" : "all";
    out[s.key] = p;
  }
  return out;
}

const ALL = build(Object.fromEntries(SECTIONS.map((s) => [s.key, quickPerm(s.key, "full")])));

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

/** True when this person sees only their own records in a section. */
export function ownOnly(user: { role: string; perms?: Permissions } | null | undefined, section: ScopedSection): boolean {
  return user?.role !== "ADMIN" && user?.perms?.[section]?.scope === "own";
}

/** Sections where this person may approve other people's delete requests. */
export function approvableSections(user: { role: string; perms?: Permissions } | null | undefined): Section[] {
  return SECTIONS.filter((s) => userCan(user, s.key, "approve")).map((s) => s.key);
}

export function sectionLabel(section: string): string {
  return SECTIONS.find((s) => s.key === section)?.label ?? section;
}
