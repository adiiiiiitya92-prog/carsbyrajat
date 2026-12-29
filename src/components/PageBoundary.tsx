import { Component, type ReactNode } from "react";
import { useLocation } from "react-router";
import { NotFoundError } from "@/lib/loader";
import NotFound from "@/pages/NotFound";
import ErrorPage from "@/pages/ErrorPage";
import { isStaleBuildError, reloadForNewBuild } from "@/lib/staleBuild";

class Boundary extends Component<{ children: ReactNode }, { error: Error | null; reloading: boolean }> {
  state = { error: null as Error | null, reloading: false };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  componentDidCatch(error: Error) {
    // Old build still open after a deploy: load the new one instead of showing an error.
    if (isStaleBuildError(error) && reloadForNewBuild()) this.setState({ reloading: true });
  }
  render() {
    const { error, reloading } = this.state;
    if (!error) return this.props.children;
    if (reloading) return <PageLoading />;
    if (error instanceof NotFoundError) return <NotFound />;
    return <ErrorPage error={error} reset={() => this.setState({ error: null })} />;
  }
}

/** 404 and error pages for whatever is inside; starts fresh on every new address. */
export function PageBoundary({ children }: { children: ReactNode }) {
  const { pathname, search } = useLocation();
  return <Boundary key={pathname + search}>{children}</Boundary>;
}

/** Shown while a page's data loads for the first time. */
export function PageLoading({ dark }: { dark?: boolean }) {
  return (
    <div role="status" aria-label="Loading" className={`flex min-h-[60dvh] items-center justify-center ${dark ? "bg-ink-950" : ""}`}>
      <span className="h-9 w-9 animate-spin rounded-full border-[3px] border-ink-200 border-t-brand-500" />
    </div>
  );
}
