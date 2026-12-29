import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { useLoader } from "@/lib/loader";
import { Meta } from "@/components/Meta";
import { PageLoading } from "@/components/PageBoundary";
import { timeAgo } from "@/lib/format";
import { decideApproval } from "@/actions/admin";
import { PageHeader, Panel, EmptyState } from "@/components/admin/ui";
import { actionError, afterDelete } from "@/components/admin/AdminUser";
import { sectionLabel } from "@/lib/permissions";

const STATUS: Record<string, { label: string; cls: string }> = {
  PENDING: { label: "Waiting", cls: "bg-amber-50 text-amber-800 ring-amber-200" },
  APPROVED: { label: "Approved · deleted", cls: "bg-emerald-50 text-emerald-700 ring-emerald-200" },
  REJECTED: { label: "Rejected · kept", cls: "bg-ink-100 text-ink-600 ring-ink-200" },
};

type Req = { id: string; section: string; label: string; requestedByName: string; requestedByEmail: string; status: string; decidedByEmail: string | null; decidedAt: Date | null; createdAt: Date };

function Decide({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const run = (approve: boolean) =>
    start(async () => {
      try {
        afterDelete(await decideApproval(id, approve));
        router.refresh();
      } catch (e) {
        alert(actionError(e));
      }
    });
  return (
    <span className={`flex gap-2 ${pending ? "opacity-50" : ""}`}>
      <button type="button" disabled={pending} onClick={() => confirm("Approve and delete it permanently now?") && run(true)} className="btn-outline !py-2 text-red-600 hover:!border-red-600">
        Approve &amp; delete
      </button>
      <button type="button" disabled={pending} onClick={() => run(false)} className="btn-dark !py-2">
        Reject
      </button>
    </span>
  );
}

function Row({ r, admin }: { r: Req; admin: boolean }) {
  const st = STATUS[r.status] ?? STATUS.PENDING;
  return (
    <li className="flex flex-wrap items-center gap-4 px-5 py-4">
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-ink-100 px-2.5 py-0.5 text-xs font-semibold text-ink-700">{sectionLabel(r.section)}</span>
          <span className="font-semibold text-ink-900">{r.label}</span>
        </span>
        <span className="mt-1 block text-sm text-ink-500">
          Requested by {r.requestedByName} ({r.requestedByEmail}) · {timeAgo(r.createdAt)}
          {r.decidedAt && ` · ${r.status === "APPROVED" ? "approved" : "rejected"} by ${r.decidedByEmail} ${timeAgo(r.decidedAt)}`}
        </span>
      </span>
      {admin && r.status === "PENDING" ? <Decide id={r.id} /> : <span className={`rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${st.cls}`}>{st.label}</span>}
    </li>
  );
}

export default function ApprovalsPage() {
  const data = useLoader("adminApprovals");
  if (!data) return <PageLoading />;
  const { me, pending, decided } = data;
  const admin = me.role === "ADMIN";

  return (
    <>
      <Meta admin title="Approvals" />
      <PageHeader
        title="Approvals"
        subtitle={admin ? "Delete requests from staff. Nothing is deleted until you approve it." : "Your delete requests. An admin approves or rejects each one."}
      />
      <div className="space-y-6">
        <Panel title={`Waiting · ${pending.length}`}>
          {pending.length ? (
            <ul className="divide-y divide-ink-100">{pending.map((r) => <Row key={r.id} r={r} admin={admin} />)}</ul>
          ) : (
            <EmptyState title="Nothing waiting" text={admin ? "Delete requests from staff will appear here." : "You have no delete requests waiting."} />
          )}
        </Panel>
        {decided.length > 0 && (
          <Panel title="Recently decided">
            <ul className="divide-y divide-ink-100">{decided.map((r) => <Row key={r.id} r={r} admin={false} />)}</ul>
          </Panel>
        )}
      </div>
    </>
  );
}
