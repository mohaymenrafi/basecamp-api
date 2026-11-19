# syntax=docker/dockerfile:1

# --- State 1: install production dependencies ---
FROM node:26-slim AS deps
WORKDIR /app

# Node 25+ images do not ship corepack, so install pnpm with npm.
# Same version as "packageManager" in package.json.
RUN npm install -g pnpm@12.6.0

# Only the files pnpm needs. Docker caches this layer until one of them changes.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --prod --frozen-lockfile

# ---- Stage 2: the image that runs ----
FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production

COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
COPY --chown=node:node scripts ./scripts
COPY --chown=node:node public ./public

# The node image ships a non-root user called "node".
USER node

EXPOSE 8000

HEALTHCHECK --interval=10s --timeout=3s --start-period=10s --retries=3 \
    CMD [ "node", "-e", "fetch('http://127.0.0.1:' + (process.env.PORT || 8000) + '/api/v1/health').then(r => process.exit(r.ok ? 0 : 1), () => process.exit(1))" ]

# Exec form, and node directly (not "pnpm start"), so SIGTERM reaches Node
# and the Day 7 graceful shutdown runs.

CMD ["node", "src/index.ts"]
