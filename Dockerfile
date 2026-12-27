FROM node:26-bookworm-slim AS build
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ && rm -rf /var/lib/apt/lists/*
COPY package*.json ./
ENV HUSKY=0
RUN --mount=type=cache,target=/root/.npm npm ci --ignore-scripts
COPY . .
RUN npm rebuild better-sqlite3 && npm run postinstall && npm run build
RUN npm prune --omit=dev --ignore-scripts

FROM node:26-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3000 DATABASE_PATH=/data/database.db
COPY --from=build --chown=node:node /app/.output ./.output
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/package.json ./package.json
COPY --from=build --chown=node:node /app/server/db ./server/db
COPY --from=build --chown=node:node /app/server/services/auth-core.ts ./server/services/auth-core.ts
COPY --from=build --chown=node:node /app/server/services/auth-errors.ts ./server/services/auth-errors.ts
COPY --from=build --chown=node:node /app/server/repositories/admin-auth.ts ./server/repositories/admin-auth.ts
COPY --from=build --chown=node:node /app/shared/password-policy.ts ./shared/password-policy.ts
COPY --from=build --chown=node:node /app/server/services/backup-core.ts ./server/services/backup-core.ts
COPY --from=build --chown=node:node /app/scripts ./scripts
RUN mkdir -p /data && chown node:node /data
HEALTHCHECK --interval=10s --timeout=4s --start-period=15s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:3000/api/health',{redirect:'error'}).then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
USER node
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]

