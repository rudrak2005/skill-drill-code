# Production Dockerfile for apps/api (Firebase Cloud Run / App Hosting)
FROM node:22-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/config/package.json ./packages/config/
COPY packages/database/package.json ./packages/database/
COPY packages/schemas/package.json ./packages/schemas/
COPY packages/types/package.json ./packages/types/

RUN pnpm install --frozen-lockfile

COPY packages ./packages
COPY database ./database
COPY apps/api ./apps/api

RUN pnpm --filter @algoarenaai/database build && pnpm --filter api build

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "apps/api/dist/main.js"]
