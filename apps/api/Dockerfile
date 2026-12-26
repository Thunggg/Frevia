# ============================================================
# Frevia Backend API (NestJS + Prisma) — Multi-stage Build
# Build context: ./Frevia
# ============================================================
FROM node:22-alpine AS builder

RUN corepack enable \
    && apk add --no-cache libc6-compat openssl

WORKDIR /app

# Copy workspace manifests first for better layer caching
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages/shared-type/package.json ./packages/shared-type/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/eslint-config/package.json ./packages/eslint-config/package.json
COPY packages/typescript-config/package.json ./packages/typescript-config/package.json
COPY apps/api/prisma.config.ts ./apps/api/prisma.config.ts
COPY apps/api/prisma ./apps/api/prisma

# Dummy URL only for build-time `prisma generate` (real URL injected at runtime)
ENV DIRECT_URL="postgresql://postgres:postgres@localhost:5432/frevia"

RUN pnpm install --frozen-lockfile

# Copy full workspace source (filtered by .dockerignore)
COPY . .

# Build in strict dependency order: Prisma Client -> @shared/types -> api
RUN pnpm --filter api exec prisma generate \
    && pnpm --filter @shared/types run build \
    && pnpm --filter api run build

# ============================================================
# Production runner
# ============================================================
FROM node:22-alpine AS runner

RUN apk add --no-cache libc6-compat openssl wget

WORKDIR /app

ENV NODE_ENV=production \
    PORT=3000

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/prisma.config.ts ./apps/api/prisma.config.ts
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma
COPY --from=builder /app/packages/shared-type/dist ./packages/shared-type/dist
COPY --from=builder /app/packages/shared-type/package.json ./packages/shared-type/package.json

RUN mkdir -p /app/uploads

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
    CMD wget -qO- "http://127.0.0.1:${PORT}/api" >/dev/null 2>&1 || exit 1

CMD ["node", "apps/api/dist/src/main.js"]
