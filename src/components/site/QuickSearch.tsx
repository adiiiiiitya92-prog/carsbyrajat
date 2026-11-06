import { BODY_TYPES, BUDGETS } from "@/lib/constants";
import { SearchIcon } from "@/components/icons";

/** Plain GET form → works without JS, shareable URLs. */
export function QuickSearch({ brands }: { brands: string[] }) {
  return (
    <form action="/cars" method="get" role="search" aria-label="Find a car" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto]">
      <div>
        <label htmlFor="qs-brand" className="sr-only">Brand</label>
        <select id="qs-brand" name="brand" className="field" defaultValue="">
          <option value="">All brands</option>
          {brands.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="qs-budget" className="sr-only">Budget</label>
        <select id="qs-budget" name="budget" className="field" defaultValue="">
          <option value="">Any budget</option>
          {BUDGETS.map((b) => (
            <option key={b.value} value={b.value}>{b.label}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="qs-body" className="sr-only">Body type</label>
        <select id="qs-body" name="body" className="field" defaultValue="">
          <option value="">Any body type</option>
          {BODY_TYPES.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
      </div>
      <button type="submit" className="btn-dark h-full min-h-12 sm:col-span-2 lg:col-span-1 lg:px-7">
        <SearchIcon size={18} /> Search Cars
      </button>
    </form>
  );
}
