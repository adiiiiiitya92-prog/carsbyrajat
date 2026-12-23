import { Navigate } from "react-router";
import { Meta } from "@/components/Meta";
import { useLoader } from "@/lib/loader";
import { LoginForm } from "./LoginForm";

export default function LoginPage() {
  const session = useLoader("adminSession");
  if (session?.signedIn) return <Navigate to="/admin" replace />;
  return (
    <main className="relative flex min-h-dvh items-center justify-center overflow-hidden bg-ink-950 px-4 py-10">
      <Meta title="Admin Login" noindex />
      <div aria-hidden className="pointer-events-none absolute -top-40 left-1/2 h-[30rem] w-[30rem] -translate-x-1/2 rounded-full bg-brand-400/20 blur-3xl" />
      <div className="relative w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/logo.webp" alt="Cars By Rajat" width={220} height={137} className="mx-auto w-48" />
        <div className="mt-8 rounded-3xl border border-white/10 bg-white p-7 shadow-lift">
          <h1 className="font-display text-xl font-bold text-ink-900">Admin sign in</h1>
          <p className="mb-6 mt-1 text-sm text-ink-500">Manage cars, enquiries and site settings.</p>
          <LoginForm />
        </div>
      </div>
    </main>
  );
}
