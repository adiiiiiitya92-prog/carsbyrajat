import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import { changePassword } from "@/actions/admin";
import { PageHeader, Panel } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";

export default function AccountPage() {
  const data = useLoader("adminMe");
  if (!data) return <PageLoading />;
  const { me } = data;

  return (
    <>
      <Meta admin title="My account" />
      <PageHeader title="My account" subtitle={`${me.name} · ${me.email} · ${me.role === "ADMIN" ? "Admin" : "Editor"}`} />
      <Panel title="Change password" className="max-w-xl">
        <ActionForm action={changePassword} submitLabel="Update password" resetOnSuccess className="space-y-4 p-5">
          <div>
            <label htmlFor="current" className="field-label">Current password</label>
            <input id="current" name="current" type="password" required autoComplete="current-password" className="field" />
          </div>
          <div>
            <label htmlFor="next" className="field-label">New password</label>
            <input id="next" name="next" type="password" required minLength={10} autoComplete="new-password" className="field" />
            <p className="mt-1 text-xs text-ink-500">At least 10 characters with letters and numbers. All other devices will be signed out.</p>
          </div>
          <div>
            <label htmlFor="confirm" className="field-label">Confirm new password</label>
            <input id="confirm" name="confirm" type="password" required autoComplete="new-password" className="field" />
          </div>
        </ActionForm>
      </Panel>
    </>
  );
}
