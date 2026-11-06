"use client";

import { useEffect, useState } from "react";

/** Server-rendered year, refreshed on the client so cached pages never show a stale year. */
export function CopyrightYear() {
  const [year, setYear] = useState(() => new Date().getFullYear());
  useEffect(() => setYear(new Date().getFullYear()), []);
  return <span suppressHydrationWarning>{year}</span>;
}
