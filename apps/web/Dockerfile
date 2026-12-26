# ============================================================
# Frevia Frontend Web (Next.js Standalone) — Multi-stage Build
# Build context: ./Frevia
# ============================================================
FROM node:22-alpine AS builder

RUN corepack enable \
    && apk add --no-cache libc6-compat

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

# Dummy URL only for build-time `postinstall` (`prisma generate`)
ENV DIRECT_URL="postgresql://postgres:postgres@localhost:5432/frevia"

RUN pnpm install --frozen-lockfile

# Copy full workspace source (filtered by .dockerignore)
COPY . .

# Build-time env vars (inlined into Next.js rewrites & client bundle)
ARG NESTJS_API_URL=http://frevia-backend:3000
ARG APP_URL=http://localhost:3001
ARG NEXT_PUBLIC_SOCKET_URL=http://localhost:3002
ARG NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=

ENV NESTJS_API_URL=${NESTJS_API_URL} \
    APP_URL=${APP_URL} \
    NEXT_PUBLIC_SOCKET_URL=${NEXT_PUBLIC_SOCKET_URL} \
    NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=${NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY} \
    NEXT_TELEMETRY_DISABLED=1

# Build workspace dependencies before Next.js
RUN pnpm --filter @shared/types run build \
    && pnpm --filter web run build

# ============================================================
# Production runner
# ============================================================
FROM node:22-alpine AS runner

RUN apk add --no-cache libc6-compat wget

WORKDIR /app

ENV NODE_ENV=production \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    NEXT_TELEMETRY_DISABLED=1

COPY --from=builder /app/apps/web/public ./apps/web/public
COPY --from=builder /app/apps/web/.next/standalone ./
COPY --from=builder /app/apps/web/.next/static ./apps/web/.next/static

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
    CMD wget -qO- "http://127.0.0.1:${PORT}" >/dev/null 2>&1 || exit 1

CMD ["node", "./apps/web/server.js"]
