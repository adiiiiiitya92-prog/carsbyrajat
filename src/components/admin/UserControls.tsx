"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { updateUser } from "@/app/admin/actions";

export function UserControls({ id, role, active, self }: { id: string; role: string; active: boolean; self: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (patch: { role?: "ADMIN" | "EDITOR"; active?: boolean }) =>
    start(async () => {
      try {
        await updateUser(id, patch);
        router.refresh();
      } catch (e) {
        alert(e instanceof Error ? e.message : "Failed");
      }
    });

  if (self) return <span className="rounded-full bg-ink-900 px-3 py-1 text-xs font-semibold text-white">{role === "ADMIN" ? "Admin" : "Editor"}</span>;

  return (
    <span className={`flex items-center gap-2 ${pending ? "opacity-50" : ""}`}>
      <label className="sr-only" htmlFor={`role-${id}`}>Role</label>
      <select id={`role-${id}`} value={role} disabled={pending} onChange={(e) => run({ role: e.target.value as "ADMIN" | "EDITOR" })} className="field !w-auto !py-1.5 !text-sm" style={{ fontSize: 14 }}>
        <option value="EDITOR">Editor</option>
        <option value="ADMIN">Admin</option>
      </select>
      <button
        type="button"
        disabled={pending}
        onClick={() => (active ? confirm("Disable this user? They will be signed out immediately.") && run({ active: false }) : run({ active: true }))}
        className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${active ? "bg-emerald-50 text-emerald-700 ring-emerald-200" : "bg-red-50 text-red-700 ring-red-200"}`}
      >
        {active ? "Active" : "Disabled"}
      </button>
    </span>
  );
}
