import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const g = globalThis as unknown as { _prisma?: PrismaClient };
const perRequest = new WeakMap<object, PrismaClient>();

const onWorkers = () => typeof navigator !== "undefined" && navigator.userAgent === "Cloudflare-Workers";

const connect = (config: ConstructorParameters<typeof PrismaPg>[0]) => new PrismaClient({ adapter: new PrismaPg(config) });

/** PostgreSQL: through Hyperdrive on Cloudflare Workers, through DATABASE_URL everywhere else. */
export async function db(): Promise<PrismaClient> {
  if (onWorkers()) {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env, ctx } = await getCloudflareContext({ async: true });
    // Workers forbids using a socket opened by another request, so the client lives as long as its request.
    let client = perRequest.get(ctx);
    if (!client) {
      client = connect({ connectionString: (env as CloudflareEnv).HYPERDRIVE.connectionString, max: 5 });
      perRequest.set(ctx, client);
    }
    return client;
  }
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
  return (g._prisma ??= connect({ connectionString: process.env.DATABASE_URL, max: 10 }));
}
