const MAX_WIDTH = 1600;
const MAX_HEIGHT = 2133;

const toBlob = (c: HTMLCanvasElement, type: string, quality: number) => new Promise<Blob | null>((r) => c.toBlob(r, type, quality));

/** Shrinks a photo in the browser before upload; also strips EXIF (location) and applies rotation. */
export async function preparePhoto(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
  const scale = Math.min(1, MAX_WIDTH / bmp.width, MAX_HEIGHT / bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bmp.width * scale));
  canvas.height = Math.max(1, Math.round(bmp.height * scale));
  const ctx = canvas.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  // Browsers without WebP encoding (Safari) return PNG here, which is huge for photos: use JPEG instead.
  const webp = await toBlob(canvas, "image/webp", 0.86);
  const blob = webp?.type === "image/webp" ? webp : await toBlob(canvas, "image/jpeg", 0.88);
  if (!blob) throw new Error("Could not read this photo");
  return blob;
}
