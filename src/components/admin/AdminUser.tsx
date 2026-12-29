import { createContext, useContext } from "react";

import type { SessionUser } from "@server/lib/auth";
import { userCan, type PermAction, type Section } from "@/lib/permissions";

/** The signed-in team member, for showing only the buttons they may use (the API checks again). */
const AdminUserContext = createContext<SessionUser | null>(null);
export const AdminUserProvider = AdminUserContext.Provider;

export function useAdminUser() {
  return useContext(AdminUserContext);
}

/** can("cars", "delete") → may this person do it. needsApproval("cars") → their delete goes to an admin first. */
export function usePerms() {
  const u = useContext(AdminUserContext);
  return {
    isAdmin: u?.role === "ADMIN",
    can: (section: Section, action: PermAction = "view") => userCan(u, section, action),
    needsApproval: (section: Section) => !!u?.perms?.[section]?.approval,
  };
}

/** Alert after a delete: says when it went to an admin for approval instead. */
export function afterDelete(result: unknown) {
  const r = result as { pending?: boolean; message?: string } | null | undefined;
  if (r?.message) alert(r.message);
}

/** The error text for a failed admin action. */
export function actionError(e: unknown) {
  return e instanceof Error && e.message ? e.message : "Action failed. Please try again.";
}

/** Banner on a page the person may look at but not change. */
export function ReadOnlyNote() {
  return <p role="note" className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">You can view this page, but not change it. Ask an admin if you need edit access.</p>;
}
