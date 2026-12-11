# Production Dockerfile for apps/api (Render / Cloud Run)
FROM node:22-slim AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable \
 && apt-get update && apt-get install -y --no-install-recommends \
    ca-certificates \
    g++ \
    gcc \
    python3 \
    openjdk-17-jdk-headless \
 && rm -rf /var/lib/apt/lists/* \
 && BITS_DIR="$(find /usr/include -path '*/bits/stdc++.h' -print -quit | xargs -r dirname)" \
 && if [ -n "$BITS_DIR" ]; then \
      mkdir -p "${BITS_DIR}/stdc++.h.gch"; \
      g++ -std=c++17 -O2 -x c++-header "${BITS_DIR}/stdc++.h" -o "${BITS_DIR}/stdc++.h.gch/c++17.gch"; \
      g++ -std=c++20 -O2 -x c++-header "${BITS_DIR}/stdc++.h" -o "${BITS_DIR}/stdc++.h.gch/c++20.gch"; \
      printf '#include <bits/stdc++.h>\nint main(){return 0;}\n' | g++ -std=c++17 -O2 -Winvalid-pch -Werror -x c++ - -o /tmp/pch-check && rm -f /tmp/pch-check; \
    fi \
 && java -Xshare:dump >/dev/null 2>&1 || true

WORKDIR /app

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json ./apps/api/
COPY packages/config/package.json ./packages/config/
COPY packages/database/package.json ./packages/database/
COPY packages/execution-protocol/package.json ./packages/execution-protocol/
COPY packages/language-registry/package.json ./packages/language-registry/
COPY packages/schemas/package.json ./packages/schemas/
COPY packages/types/package.json ./packages/types/
COPY packages/ui/package.json ./packages/ui/

RUN pnpm install --frozen-lockfile

COPY packages ./packages
COPY database ./database
COPY apps/api ./apps/api

RUN pnpm --filter @algoarenaai/execution-protocol build \
 && pnpm --filter @algoarenaai/language-registry build \
 && pnpm --filter @algoarenaai/database build \
 && pnpm --filter api build

ENV NODE_ENV=production
ENV PORT=8080
ENV NODE_OPTIONS="--max-old-space-size=256"
EXPOSE 8080

CMD ["node", "apps/api/dist/main.js"]
