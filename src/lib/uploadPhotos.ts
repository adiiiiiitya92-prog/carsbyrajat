import type { UploadTicket } from "@server/lib/images";

export type UploadedPhoto = { file: string; width: number; height: number };
type Tickets = { url: string; tickets: UploadTicket[] } | { error: string };

/** Uploads prepared photos from the browser straight to Cloudinary, three at a time.
 *  `getTickets` is a server action that checks the login and signs one upload per photo. */
export async function uploadPhotos(photos: Blob[], getTickets: (count: number) => Promise<Tickets>, onProgress?: (done: number) => void) {
  if (!photos.length) return [];
  const t = await getTickets(photos.length);
  if ("error" in t) throw new Error(t.error);
  const out: UploadedPhoto[] = new Array(photos.length);
  let next = 0;
  let done = 0;
  const worker = async () => {
    while (next < photos.length) {
      const i = next++;
      const body = new FormData();
      for (const [k, v] of Object.entries(t.tickets[i].fields)) body.append(k, v);
      body.append("file", photos[i]);
      const res = await fetch(t.url, { method: "POST", body });
      const json = (await res.json().catch(() => null)) as { width?: number; height?: number; error?: { message?: string } } | null;
      if (!res.ok) throw new Error(`Photo ${i + 1} did not upload: ${json?.error?.message ?? res.statusText}`);
      out[i] = { file: t.tickets[i].base, width: json?.width ?? 0, height: json?.height ?? 0 };
      onProgress?.(++done);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
  return out;
}
