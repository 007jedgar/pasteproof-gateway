# syntax=docker/dockerfile:1
FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10 --activate

# ── builder ──────────────────────────────────────────────────────────────────
FROM base AS builder
WORKDIR /app

# Native addon build deps (better-sqlite3)
RUN apk add --no-cache python3 make g++

COPY package.json pnpm-workspace.yaml pnpm-lock.yaml tsconfig.base.json ./
COPY apps/gateway/package.json ./apps/gateway/package.json
COPY packages/core/package.json ./packages/core/package.json
COPY packages/detectors/package.json ./packages/detectors/package.json
COPY packages/vault/package.json ./packages/vault/package.json

RUN pnpm install --frozen-lockfile

COPY apps/gateway ./apps/gateway
COPY packages ./packages

RUN pnpm --filter @pasteproof/gateway build

# Flatten to a standalone deployment directory
RUN pnpm deploy --filter @pasteproof/gateway --prod /app/deploy

# ── runtime ───────────────────────────────────────────────────────────────────
FROM node:22-alpine AS runtime
WORKDIR /app

COPY --from=builder /app/deploy .

RUN mkdir -p /data && chmod 700 /data

EXPOSE 8787

ENV VAULT_PATH=/data/pasteproof.db
ENV PASTEPROOF_CONFIG_DIR=/data

CMD ["node", "dist/index.js"]
