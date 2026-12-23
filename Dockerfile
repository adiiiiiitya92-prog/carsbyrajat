# ── API-only image (the website itself deploys to Vercel) ──
FROM node:22-alpine

# openssl: needed by Prisma's engines on Alpine
RUN apk add --no-cache dumb-init openssl

WORKDIR /app

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY prisma/schema.prisma ./prisma/schema.prisma
RUN npx prisma generate

COPY backend/server.mjs ./

ENV NODE_ENV=production
ENV PORT=3010
EXPOSE 3010

USER node
ENTRYPOINT ["dumb-init", "--"]
CMD ["node", "server.mjs"]
