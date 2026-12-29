import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updatePermissions } from "@/actions/admin";
import { ACTION_LABEL, ALL_ACTIONS, PRESETS, SECTIONS, isScoped, quickPerm, type PermAction, type Permissions, type Scope, type Section } from "@/lib/permissions";
import { actionError } from "./AdminUser";

type Key = PermAction | "approval";

/** One staff member's access: a row per admin section, a column per action, data scope, and quick None / View / Full. */
export function PermissionEditor({ id, name, initial, onDone }: { id: string; name: string; initial: Permissions; onDone: () => void }) {
  const router = useRouter();
  const [perms, setPerms] = useState<Permissions>(initial);
  const [pending, start] = useTransition();
  const [saved, setSaved] = useState(false);

  const update = (section: Section, fn: (p: Permissions[Section]) => Permissions[Section]) => {
    setSaved(false);
    setPerms((prev) => ({ ...prev, [section]: fn({ ...prev[section] }) }));
  };

  const set = (section: Section, key: Key, on: boolean) =>
    update(section, (p) => {
      p[key] = on;
      if (key === "view" && !on) Object.assign(p, quickPerm(section, "none"), { scope: p.scope });
      if (key !== "view" && on) p.view = true;
      if (key === "delete" && !on) p.approval = false;
      if (key === "approval" && on) p.delete = true;
      return p;
    });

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

  const box = (label: string, checked: boolean, onChange: (on: boolean) => void, accent = "accent-ink-900") => (
    <input type="checkbox" aria-label={label} checked={checked} onChange={(e) => onChange(e.target.checked)} className={`h-5 w-5 cursor-pointer rounded ${accent}`} />
  );
  const dot = <span className="text-ink-300" aria-hidden>·</span>;
  const head = "px-2 py-3 text-center text-[11px] font-semibold uppercase tracking-wider text-ink-500";

  return (
    <div className="border-t border-ink-100 bg-ink-50/60 px-3 py-5 sm:px-5">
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
            <option value="">Choose a role…</option>
            {PRESETS.map((p, i) => (
              <option key={p.label} value={i}>{p.label}</option>
            ))}
          </select>
        </label>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-ink-100 bg-white">
        <table className="w-full min-w-[920px] text-sm">
          <thead className="bg-ink-50">
            <tr className="border-b border-ink-100">
              <th className="sticky left-0 z-10 bg-ink-50 px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wider text-ink-500">Module</th>
              {ALL_ACTIONS.map((a) => (
                <th key={a} className={head}>{ACTION_LABEL[a]}</th>
              ))}
              <th className={head} title="Their delete goes to an admin or manager first">Needs OK</th>
              <th className={`${head} !text-left`}>Data scope</th>
              <th className={`${head} !text-left`}>Quick</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ink-100">
            {SECTIONS.map((s) => {
              const p = perms[s.key];
              const has = (a: PermAction) => (s.actions as readonly PermAction[]).includes(a);
              return (
                <tr key={s.key}>
                  <td className="sticky left-0 z-10 bg-white px-4 py-3">
                    <span className="block font-semibold text-ink-900">{s.label}</span>
                    <span className="hidden text-xs text-ink-500 sm:block">{s.hint}</span>
                  </td>
                  {ALL_ACTIONS.map((a) => (
                    <td key={a} className="px-2 py-3 text-center">
                      {has(a) ? box(`${s.label}: ${ACTION_LABEL[a]}`, p[a], (on) => set(s.key, a, on)) : dot}
                    </td>
                  ))}
                  <td className="px-2 py-3 text-center">
                    {has("delete") ? box(`${s.label}: delete needs approval`, p.approval, (on) => set(s.key, "approval", on), "accent-amber-600") : dot}
                  </td>
                  <td className="px-2 py-3">
                    {isScoped(s.key) ? (
                      <select
                        aria-label={`${s.label}: data scope`}
                        title={s.scopeHint ?? undefined}
                        disabled={!p.view}
                        value={p.scope}
                        onChange={(e) => update(s.key, (q) => ({ ...q, scope: e.target.value as Scope }))}
                        className="field !w-24 !py-1.5 !text-sm disabled:opacity-40"
                        style={{ fontSize: 14 }}
                      >
                        <option value="all">All</option>
                        <option value="own">Own</option>
                      </select>
                    ) : (
                      <span className="pl-3">{dot}</span>
                    )}
                  </td>
                  <td className="px-2 py-3">
                    <span className="flex gap-1">
                      {(["none", "view", "full"] as const).map((lvl) => (
                        <button
                          key={lvl}
                          type="button"
                          onClick={() => update(s.key, (q) => ({ ...quickPerm(s.key, lvl), scope: lvl === "full" ? "all" : q.scope }))}
                          className="rounded-lg px-2.5 py-1 text-xs font-medium capitalize text-ink-600 hover:bg-ink-100 hover:text-ink-900"
                        >
                          {lvl}
                        </button>
                      ))}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <ul className="mt-3 space-y-1 text-xs text-ink-500">
        <li>Any tick also turns on View. <b>Export</b> = download CSV. <b>Approve</b> = may approve or reject other people&apos;s delete requests in that module.</li>
        <li><b>Needs OK</b> = their delete goes to the Approvals page and happens only after an admin (or someone with Approve) agrees.</li>
        <li><b>Data scope Own</b>: Enquiries assigned to them · Requirements and Follow-ups they added (or for their enquiries).</li>
        <li>Team &amp; roles always stays with admins.</li>
      </ul>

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
