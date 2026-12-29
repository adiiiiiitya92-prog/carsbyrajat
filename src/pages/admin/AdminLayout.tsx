import { Outlet } from "react-router";
import { AdminShell } from "@/components/admin/AdminShell";
import { Meta } from "@/components/Meta";
import { PageBoundary, PageLoading } from "@/components/PageBoundary";
import { useLoader } from "@/lib/loader";
import { AdminUserProvider } from "@/components/admin/AdminUser";

/** Every admin page: checks the session (no session → login page) and shows the side menu with counts. */
export default function AdminLayout() {
  const data = useLoader("adminShell");
  if (!data) return <PageLoading dark />;
  const { user, newLeads, openRequirements, dueFollowUps, pendingApprovals } = data;
  return (
    <AdminUserProvider value={user}>
      <AdminShell user={user} newLeads={newLeads} openRequirements={openRequirements} dueFollowUps={dueFollowUps} pendingApprovals={pendingApprovals}>
        <Meta admin />
        <PageBoundary>
          <Outlet />
        </PageBoundary>
      </AdminShell>
    </AdminUserProvider>
  );
}
