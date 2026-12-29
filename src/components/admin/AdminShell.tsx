
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/actions/admin";
import type { SessionUser } from "@server/lib/auth";
import { userCan, type Section } from "@/lib/permissions";
import {
  AlertIcon, CalendarIcon, CheckIcon, CarIcon, DocIcon, CloseIcon, ExternalIcon, GridIcon, InboxIcon, LayersIcon, LogoutIcon, MegaphoneIcon, MenuIcon, PlusIcon, SettingsIcon, UserIcon, UsersIcon,
} from "@/components/icons";

export function AdminShell({ user, newLeads, openRequirements, dueFollowUps, pendingApprovals, children }: { user: SessionUser; newLeads: number; openRequirements: number; dueFollowUps: number; pendingApprovals: number; children: React.ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);

  const isAdmin = user.role === "ADMIN";
  const all: { href: string; label: string; icon: typeof GridIcon; exact?: boolean; badge?: number; section?: Section; show?: boolean }[] = [
    { href: "/admin", label: "Dashboard", icon: GridIcon, exact: true, show: true },
    { href: "/admin/cars", label: "Cars", icon: CarIcon, section: "cars" },
    { href: "/admin/placement", label: "Placement", icon: LayersIcon, section: "placement" },
    { href: "/admin/ads", label: "Ads", icon: MegaphoneIcon, section: "ads" },
    { href: "/admin/leads", label: "Enquiries", icon: InboxIcon, badge: newLeads, section: "leads" },
    { href: "/admin/requirements", label: "Requirements", icon: DocIcon, badge: openRequirements, section: "requirements" },
    { href: "/admin/follow-ups", label: "Follow-ups", icon: CalendarIcon, badge: dueFollowUps, section: "followUps" },
    { href: "/admin/approvals", label: "Approvals", icon: CheckIcon, badge: pendingApprovals, show: isAdmin || (pendingApprovals ?? 0) > 0 || hasApproval(user) },
    { href: "/admin/settings", label: "Site settings", icon: SettingsIcon, section: "settings" },
    { href: "/admin/users", label: "Team & roles", icon: UsersIcon, show: isAdmin },
    { href: "/admin/activity", label: "Errors & activity", icon: AlertIcon, section: "activity" },
    { href: "/admin/account", label: "My account", icon: UserIcon, show: true },
  ];
  const nav = all.filter((n) => (n.section ? userCan(user, n.section, "view") : n.show));
  const active = (href: string, exact?: boolean) => (exact ? pathname === href : pathname.startsWith(href));

  const Sidebar = (
    <div className="flex h-full flex-col">
      <Link href="/admin" className="flex items-center gap-3 px-5 py-6" aria-label="Admin dashboard">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/images/emblem.webp" alt="" width={60} height={32} className="h-8 w-auto" />
        <span className="leading-none">
          <span className="block font-display text-sm font-extrabold tracking-wide text-white">CARS BY RAJAT</span>
          <span className="mt-1 block text-[10px] font-semibold uppercase tracking-[0.25em] text-brand-300">Admin</span>
        </span>
      </Link>
      {userCan(user, "cars", "create") && (
        <div className="px-3">
          <Link href="/admin/cars/new" className="btn-brand w-full !py-2.5">
            <PlusIcon size={18} /> Add new car
          </Link>
        </div>
      )}
      <nav aria-label="Admin" className="mt-6 flex-1 space-y-1 px-3">
        {nav.map((n) => (
          <Link
            key={n.href}
            href={n.href}
            aria-current={active(n.href, n.exact) ? "page" : undefined}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active(n.href, n.exact) ? "bg-white/10 text-white" : "text-ink-300 hover:bg-white/5 hover:text-white"
            }`}
          >
            <n.icon size={18} className={active(n.href, n.exact) ? "text-brand-300" : ""} />
            <span className="flex-1">{n.label}</span>
            {!!n.badge && <span className="rounded-full bg-brand-300 px-2 py-0.5 text-xs font-bold text-ink-900">{n.badge}</span>}
          </Link>
        ))}
      </nav>
      <div className="border-t border-white/10 p-3">
        <a href="/" target="_blank" rel="noopener noreferrer" className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ink-300 hover:bg-white/5 hover:text-white">
          <ExternalIcon size={18} /> View website
        </a>
        <div className="mt-2 flex items-center gap-3 rounded-xl bg-white/5 px-3 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand-gradient font-bold text-ink-900">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-white">{user.name}</span>
            <span className="block text-xs text-ink-400">{isAdmin ? "Admin" : "Staff"}</span>
          </span>
          <form action={logout}>
            <button type="submit" aria-label="Sign out" title="Sign out" className="flex h-9 w-9 items-center justify-center rounded-lg text-ink-300 hover:bg-white/10 hover:text-white">
              <LogoutIcon size={18} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh bg-ink-50">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 bg-ink-900 lg:block">{Sidebar}</aside>

      {/* Mobile top bar + drawer */}
      <div className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-ink-100 bg-white px-4 lg:hidden">
        <button type="button" onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="-ml-2 flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ink-50">
          <MenuIcon size={22} />
        </button>
        <span className="font-display text-sm font-bold">Admin</span>
        {userCan(user, "cars", "create") ? (
          <Link href="/admin/cars/new" aria-label="Add new car" className="-mr-2 flex h-10 w-10 items-center justify-center rounded-lg hover:bg-ink-50">
            <PlusIcon size={22} />
          </Link>
        ) : (
          <span className="w-10" />
        )}
      </div>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Admin menu">
          <div className="absolute inset-0 bg-ink-950/60" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 w-72 max-w-[85vw] overflow-y-auto bg-ink-900">
            <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="absolute right-3 top-5 flex h-9 w-9 items-center justify-center rounded-lg text-ink-300 hover:bg-white/10">
              <CloseIcon size={20} />
            </button>
            {Sidebar}
          </aside>
        </div>
      )}

      <main className="lg:pl-64">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-10 lg:py-10">{children}</div>
      </main>
    </div>
  );
}

/** Staff whose deletes need approval see the Approvals page (their own requests). */
function hasApproval(user: SessionUser) {
  return Object.values(user.perms ?? {}).some((p) => p.approval || p.approve);
}
