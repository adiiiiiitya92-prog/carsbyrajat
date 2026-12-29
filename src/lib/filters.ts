/** Catalogue filters, read from the /cars address (shared by the website and the API). */
export type CarFilters = {
  q?: string;
  brand?: string;
  model?: string;
  fuel?: string;
  transmission?: string;
  body?: string;
  budget?: string;
  sort?: string;
  /** "grid": keep the grid even when only a budget is chosen (a bare ?budget= opens the budget sliders). */
  view?: "grid";
  page?: number;
};

export function parseFilters(sp: Record<string, string | string[] | undefined>): CarFilters {
  const one = (k: string) => {
    const v = sp[k];
    const s = Array.isArray(v) ? v[0] : v;
    return s ? String(s).slice(0, 60) : undefined;
  };
  const page = Math.max(1, Math.min(500, parseInt(one("page") || "1", 10) || 1));
  return {
    q: one("q"),
    brand: one("brand"),
    model: one("model"),
    fuel: one("fuel"),
    transmission: one("transmission"),
    body: one("body"),
    budget: one("budget"),
    sort: one("sort"),
    view: one("view") === "grid" ? "grid" : undefined,
    page,
  };
}
