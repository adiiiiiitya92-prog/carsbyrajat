/* Indian mobile numbers: always stored as 10 digits, no +91, no spaces. Shared by the forms and the API. */

/** Keeps the digits, drops a leading +91 / 91 / 0 when the number is longer than 10, and stops at 10 digits. */
export function cleanMobile(input: unknown): string {
  let d = String(input ?? "").replace(/\D/g, "");
  while (d.length > 10 && (d.startsWith("91") || d.startsWith("0"))) d = d.startsWith("91") ? d.slice(2) : d.slice(1);
  return d.slice(0, 10);
}

/** A valid Indian mobile: 10 digits starting with 6, 7, 8 or 9. */
export const isMobile = (d: string) => /^[6-9]\d{9}$/.test(d);

/** The 10-digit mobile number, or null when it is not one. */
export function mobile10(input: unknown): string | null {
  const d = cleanMobile(input);
  return isMobile(d) ? d : null;
}
