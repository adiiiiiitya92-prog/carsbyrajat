
import { asError, formAction } from "@/lib/action";
import { startTransition, useActionState, useEffect, useRef } from "react";
import type { ActionResult } from "@/actions/admin";
import { AlertIcon, CheckIcon } from "@/components/icons";

/** Generic form wrapper showing success / error messages from a server action. */
export function ActionForm({
  action,
  children,
  submitLabel,
  resetOnSuccess,
  className = "space-y-4",
}: {
  action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
  children: React.ReactNode;
  submitLabel: string;
  resetOnSuccess?: boolean;
  className?: string;
}) {
  const [state, run, pending] = useActionState(formAction(action, asError), null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form ref={ref} onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => run(fd)); }} className={className}>
      {children}
      {state && (
        <p role={state.ok ? "status" : "alert"} className={`flex items-start gap-2 rounded-xl px-4 py-3 text-sm ${state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
          {state.ok ? <CheckIcon size={18} className="mt-0.5 shrink-0" /> : <AlertIcon size={18} className="mt-0.5 shrink-0" />}
          {state.ok ? state.message : state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn-dark">
        {pending ? "Saving…" : submitLabel}
      </button>
    </form>
  );
}
