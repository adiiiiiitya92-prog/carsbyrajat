import { useState } from "react";
import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import { timeAgo } from "@/lib/format";
import { createUser } from "@/actions/admin";
import { PageHeader, Panel } from "@/components/admin/ui";
import { ActionForm } from "@/components/admin/ActionForm";
import { UserControls } from "@/components/admin/UserControls";
import { PermissionEditor } from "@/components/admin/PermissionEditor";
import { PRESETS, SECTIONS, isScoped, type Permissions } from "@/lib/permissions";

/** "Cars (view, edit) · Enquiries (edit, export, own only)" */
function summary(perms: Permissions) {
  const parts = SECTIONS.filter((s) => perms[s.key].view).map((s) => {
    const p = perms[s.key];
    const acts = [
      p.create && "create",
      p.edit && "edit",
      p.delete && (p.approval ? "delete with OK" : "delete"),
      p.export && "export",
      p.approve && "approve",
      isScoped(s.key) && p.scope === "own" && "own only",
    ].filter(Boolean);
    return acts.length ? `${s.label} (${acts.join(", ")})` : `${s.label} (view)`;
  });
  return parts.length ? parts.join(" · ") : "No access yet";
}

export default function UsersPage() {
  const data = useLoader("adminUsers");
  const [editing, setEditing] = useState<string | null>(null);
  if (!data) return <PageLoading />;
  const { me, users } = data;

  return (
    <>
      <Meta admin title="Team & roles" />
      <PageHeader title="Team & roles" subtitle="Admins can do everything. For each staff member, press Access and tick what they can view, create, edit, delete, export or approve in every module, and whether they see all records or only their own." />
      <div className="grid gap-6 2xl:grid-cols-[1fr_360px]">
        <Panel title="Team members">
          <ul className="divide-y divide-ink-100">
            {users.map((u) => (
              <li key={u.id}>
                <div className="flex flex-wrap items-center gap-4 px-5 py-4">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink-100 font-bold text-ink-700">{u.name.slice(0, 1).toUpperCase()}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink-900">{u.name} {u.id === me.id && <span className="text-xs font-normal text-ink-500">(you)</span>}</span>
                    <span className="block truncate text-sm text-ink-500">{u.email} · {u.lastLoginAt ? `last login ${timeAgo(u.lastLoginAt)}` : "never logged in"}</span>
                    <span className="mt-1 block text-xs text-ink-500">{u.role === "ADMIN" ? "Full access to everything" : summary(u.perms)}</span>
                  </span>
                  {u.role !== "ADMIN" && (
                    <button type="button" onClick={() => setEditing(editing === u.id ? null : u.id)} aria-expanded={editing === u.id} className="btn-outline !px-3 !py-1.5 text-sm">
                      Access
                    </button>
                  )}
                  <UserControls id={u.id} role={u.role} active={u.active} self={u.id === me.id} />
                </div>
                {editing === u.id && u.role !== "ADMIN" && (
                  <PermissionEditor key={u.id} id={u.id} name={u.name} initial={u.perms} onDone={() => setEditing(null)} />
                )}
              </li>
            ))}
          </ul>
        </Panel>
        <Panel title="Add team member">
          <ActionForm action={createUser} submitLabel="Create user" resetOnSuccess className="space-y-4 p-5">
            <div>
              <label htmlFor="u-name" className="field-label">Name</label>
              <input id="u-name" name="name" required maxLength={60} className="field" />
            </div>
            <div>
              <label htmlFor="u-email" className="field-label">Email</label>
              <input id="u-email" name="email" type="email" required maxLength={120} className="field" autoComplete="off" />
            </div>
            <div>
              <label htmlFor="u-role" className="field-label">Role</label>
              <select id="u-role" name="role" defaultValue="EDITOR" className="field">
                <option value="EDITOR">Staff — only the access you choose</option>
                <option value="ADMIN">Admin — full access</option>
              </select>
            </div>
            <div>
              <label htmlFor="u-preset" className="field-label">Starting access (staff)</label>
              <select id="u-preset" name="preset" defaultValue="0" className="field">
                {PRESETS.map((p, i) => (
                  <option key={p.label} value={i}>{p.label}</option>
                ))}
              </select>
              <p className="mt-1 text-xs text-ink-500">Fine-tune it afterwards with the Access button next to their name.</p>
            </div>
            <div>
              <label htmlFor="u-pass" className="field-label">Temporary password</label>
              <input id="u-pass" name="password" type="password" required minLength={10} className="field" autoComplete="new-password" />
              <p className="mt-1 text-xs text-ink-500">Min 10 characters with letters and numbers. Ask them to change it after first login.</p>
            </div>
          </ActionForm>
        </Panel>
      </div>
    </>
  );
}
