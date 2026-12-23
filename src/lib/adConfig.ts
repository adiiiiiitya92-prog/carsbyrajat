export const AD_PLACEMENTS = [
  { value: "HOME_BANNER", label: "Home page banner", hint: "Wide slide below the brand strip" },
  { value: "CATALOGUE", label: "Buy Cars list", hint: "A card after every 6 cars" },
  { value: "CAR_PAGE", label: "Car details page", hint: "Banner below the car's details" },
] as const;
export type AdPlacement = (typeof AD_PLACEMENTS)[number]["value"];

/** Only same-site paths or http(s) URLs may be stored as an ad link. */
export const isSafeAdHref = (v: string) => /^\/(?!\/)/.test(v) || /^https?:\/\/[^\s]+$/i.test(v);

/** "Live" = switched on and inside its optional start/end dates. */
export function adState(a: { active: boolean; startsAt: Date | null; endsAt: Date | null }, now = new Date()) {
  if (!a.active) return "PAUSED" as const;
  if (a.startsAt && a.startsAt > now) return "SCHEDULED" as const;
  if (a.endsAt && a.endsAt < now) return "ENDED" as const;
  return "LIVE" as const;
}
