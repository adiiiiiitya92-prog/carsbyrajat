import { useMemo } from "react";
import { useLocation, useNavigate, useParams as useRouterParams, useSearchParams as useRouterSearchParams } from "react-router";
import { NotFoundError, refreshData } from "@/lib/loader";

/** next/navigation for the React Router website. */
export function useRouter() {
  const navigate = useNavigate();
  return useMemo(
    () => ({
      push: (href: string, opts?: { scroll?: boolean }) => navigate(href, { state: opts?.scroll === false ? { keepScroll: true } : undefined }),
      replace: (href: string, opts?: { scroll?: boolean }) => navigate(href, { replace: true, state: opts?.scroll === false ? { keepScroll: true } : undefined }),
      refresh: () => refreshData(),
      back: () => navigate(-1),
      forward: () => navigate(1),
      prefetch: (_href: string) => {},
    }),
    [navigate]
  );
}

export const usePathname = () => useLocation().pathname;
export const useSearchParams = () => useRouterSearchParams()[0];
export const useParams = useRouterParams;

export function notFound(): never {
  throw new NotFoundError();
}
