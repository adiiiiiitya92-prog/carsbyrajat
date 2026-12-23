# ── API image (the website itself is static files on Cloudflare) ──
FROM node:22-alpine

# openssl: needed by Prisma's engines on Alpine
RUN apk add --no-cache dumb-init openssl

WORKDIR /app

COPY server/package.json server/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npx prisma generate

# The API plus the small files it shares with the website (prices, photo URLs, form checks)
COPY tsconfig.json ./
COPY server ./server
COPY src/lib ./src/lib

ENV NODE_ENV=production
ENV PORT=3010
EXPOSE 3010

USER node
ENTRYPOINT ["dumb-init", "--"]
CMD ["node_modules/.bin/tsx", "server/index.ts"]
