"use client";

import { useEffect } from "react";

/** Counts a view without making the (cached) car page dynamic. */
export function ViewBeacon({ id }: { id: string }) {
  useEffect(() => {
    const key = `v_${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    fetch(`/api/cars/${encodeURIComponent(id)}/view`, { method: "POST", keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
