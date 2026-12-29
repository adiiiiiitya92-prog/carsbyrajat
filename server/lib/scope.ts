/* "Data scope" for staff: with scope "own" a person sees and changes only their own records.
   Enquiries: assigned to them. Requirements: added by them. Follow-ups: added by them, or for an enquiry assigned to them. */
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { ownOnly, type ScopedSection } from "@/lib/permissions";
import type { SessionUser } from "./auth";

type Who = Pick<SessionUser, "id" | "role" | "perms">;

export const leadScope = (u: Who): Prisma.EnquiryWhereInput => (ownOnly(u, "leads") ? { assignedToId: u.id } : {});

export const requirementScope = (u: Who): Prisma.RequirementWhereInput => (ownOnly(u, "requirements") ? { createdById: u.id } : {});

export const followUpScope = (u: Who): Prisma.FollowUpWhereInput =>
  ownOnly(u, "followUps") ? { OR: [{ createdById: u.id }, { enquiry: { assignedToId: u.id } }] } : {};

/** Throws unless the record is in this person's scope (or does not exist any more, which the caller handles). */
export async function assertInScope(u: Who, section: ScopedSection, id: string) {
  if (!ownOnly(u, section)) return;
  const prisma = await db();
  const where = { id: String(id) };
  const [exists, mine] =
    section === "leads"
      ? await Promise.all([prisma.enquiry.count({ where }), prisma.enquiry.count({ where: { ...where, ...leadScope(u) } })])
      : section === "requirements"
        ? await Promise.all([prisma.requirement.count({ where }), prisma.requirement.count({ where: { ...where, ...requirementScope(u) } })])
        : await Promise.all([prisma.followUp.count({ where }), prisma.followUp.count({ where: { AND: [where, followUpScope(u)] } })]);
  if (exists && !mine) throw new Error("FORBIDDEN"); // not theirs: same answer as no permission
}
