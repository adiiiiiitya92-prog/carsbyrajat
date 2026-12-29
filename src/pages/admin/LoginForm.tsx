import { asError, formAction } from "@/lib/action";
import { startTransition, useActionState } from "react";
import { login } from "@/actions/admin";

export function LoginForm() {
  const [state, action, pending] = useActionState(formAction(login, asError), null);
  return (
    <form onSubmit={(e) => { e.preventDefault(); const fd = new FormData(e.currentTarget); startTransition(() => action(fd)); }} className="space-y-4">
      <div>
        <label htmlFor="email" className="field-label">Email</label>
        <input id="email" name="email" type="email" required autoComplete="username" className="field" />
      </div>
      <div>
        <label htmlFor="password" className="field-label">Password</label>
        <input id="password" name="password" type="password" required autoComplete="current-password" className="field" />
      </div>
      {state?.error && (
        <p role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm text-red-700">{state.error}</p>
      )}
      <button type="submit" disabled={pending} className="btn-dark w-full !py-3.5">
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
