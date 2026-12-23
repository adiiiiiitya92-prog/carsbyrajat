
import { apiUrl } from "@/lib/api";
import { useEffect } from "react";

/** Counts one view per visit on the API. */
export function ViewBeacon({ id }: { id: string }) {
  useEffect(() => {
    const key = `v_${id}`;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {}
    fetch(apiUrl(`/api/cars/${encodeURIComponent(id)}/view`), { method: "POST", keepalive: true }).catch(() => {});
  }, [id]);
  return null;
}
