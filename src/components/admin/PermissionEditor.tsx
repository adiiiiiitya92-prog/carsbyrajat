import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updatePermissions } from "@/actions/admin";
import { ACTION_LABEL, PRESETS, SECTIONS, type PermAction, type Permissions, type Section } from "@/lib/permissions";
import { actionError } from "./AdminUser";

const COLS: PermAction[] = ["view", "create", "edit", "delete"];

/** One staff member's access: a row per admin section, a column per action, plus "delete needs approval". */
export function PermissionEditor({ id, name, initial, onDone }: { id: string; name: string; initial: Permissions; onDone: () => void }) {
  const router = useRouter();
  const [perms, setPerms] = useState<Permissions>(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);

  const set = (section: Section, key: PermAction | "approval", on: boolean) => {
    setSaved(false);
    setPerms((prev) => {
      const p = { ...prev[section], [key]: on };
      if (key === "view" && !on) Object.assign(p, { create: false, edit: false, delete: false, approval: false });
      if (key !== "view" && on) p.view = true;
      if (key === "delete" && !on) p.approval = false;
      if (key === "approval" && on) p.delete = true;
      return { ...prev, [section]: p };
    });
  };

  const save = () =>
    start(async () => {
      try {
        await updatePermissions(id, perms);
        setSaved(true);
        router.refresh();
      } catch (e) {
        alert(actionError(e));
      }
    });

  return (
    <div className="border-t border-ink-100 bg-ink-50/60 px-5 py-5">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <p className="flex-1 text-sm text-ink-600">
          What <b>{name}</b> can open and do. Changes apply on their next click.
        </p>
        <label className="flex items-center gap-2 text-sm">
          <span className="text-ink-500">Quick set</span>
          <select
            className="field !w-auto !py-1.5 !text-sm"
            style={{ fontSize: 14 }}
            value=""
            onChange={(e) => {
              const preset = PRESETS[Number(e.target.value)];
              if (preset) {
                setPerms(preset.perms);
                setSaved(false);
              }
            }}
          >
            <option value="">Choose…</option>
            {PRESETS.map((p, i) => (
              <option key={p.label} value={i}>{p.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto rounded-xl border border-ink-100 bg-white">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-ink-100 text-left text-xs font-semibold uppercase tracking-wider text-ink-500">
              <th className="px-4 py-3">Section</th>
              {COLS.map((c) => (
                <th key={c} className="px-2 py-3 text-center">{ACTION_LABEL[c]}</th>
              ))}
              <th className="px-2 py-3 text-center">Delete needs approval</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {SECTIONS.map((s) => {
              const p = perms[s.key];
              const has = (a: PermAction) => (s.actions as readonly PermAction[]).includes(a);
              return (
                <tr key={s.key}>
                  <td className="px-4 py-3">
                    <span className="block font-semibold text-ink-900">{s.label}</span>
                    <span className="block text-xs text-ink-500">{s.hint}</span>
                  </td>
                  {COLS.map((a) => (
                    <td key={a} className="px-2 py-3 text-center">
                      {has(a) ? (
                        <input
                          type="checkbox"
                          aria-label={`${s.label}: ${ACTION_LABEL[a]}`}
                          checked={p[a]}
                          onChange={(e) => set(s.key, a, e.target.checked)}
                          className="h-5 w-5 accent-ink-900"
                        />
                      ) : (
                        <span className="text-ink-300" aria-hidden>—</span>
                      )}
                    </td>
                  ))}
                  <td className="px-2 py-3 text-center">
                    {has("delete") ? (
                      <input
                        type="checkbox"
                        aria-label={`${s.label}: delete needs admin approval`}
                        checked={p.approval}
                        onChange={(e) => set(s.key, "approval", e.target.checked)}
                        className="h-5 w-5 accent-amber-600"
                      />
                    ) : (
                      <span className="text-ink-300" aria-hidden>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <p className="mt-3 text-xs text-ink-500">
        Create, Edit or Delete also turns on View. With &quot;Delete needs approval&quot;, their delete goes to the Approvals page and happens only after an admin approves.
        Team &amp; roles and approving deletes always stay with admins.
      </p>

      <div className="mt-4 flex items-center gap-3">
        <button type="button" disabled={pending} onClick={save} className="btn-dark !py-2">
          {pending ? "Saving…" : "Save access"}
        </button>
        <button type="button" onClick={onDone} className="btn-outline !py-2">Close</button>
        <span className="text-sm text-emerald-700" aria-live="polite">{saved ? "Saved ✓" : ""}</span>
      </div>
    </div>
  );
}
