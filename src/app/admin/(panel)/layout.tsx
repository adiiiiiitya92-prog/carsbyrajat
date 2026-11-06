import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { AdminShell } from "@/components/admin/AdminShell";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Admin · Cars By Rajat" },
  robots: { index: false, follow: false },
};
export const dynamic = "force-dynamic";

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const newLeads = await prisma.enquiry.count({ where: { status: "NEW" } });
  return (
    <AdminShell user={user} newLeads={newLeads}>
      {children}
    </AdminShell>
  );
}
