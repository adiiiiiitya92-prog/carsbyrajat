import { sha256hex } from "@/lib/crypto";

export { clientIp } from "../ctx";

export async function hashIp(ip: string) {
  return (await sha256hex(ip + (process.env.AUTH_SECRET || ""))).slice(0, 32);
}
