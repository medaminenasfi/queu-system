# Two images from one build: --target api, --target web
FROM node:24-alpine AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1 BUILD_STANDALONE=1
RUN corepack enable && pnpm config set --global store-dir /pnpm/store
COPY . .
RUN --mount=type=cache,id=dowr-pnpm,target=/pnpm/store pnpm install --frozen-lockfile
RUN pnpm build
RUN --mount=type=cache,id=dowr-pnpm,target=/pnpm/store \
  pnpm --filter @dowr/api deploy --prod --legacy /out/api

FROM node:24-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
# Needed by the migration tool
RUN apk add --no-cache openssl
COPY --from=build --chown=node:node /out/api .
USER node
EXPOSE 4100
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s CMD wget -qO- http://127.0.0.1:4100/v1/health || exit 1
CMD ["node", "dist/main.js"]

FROM node:24-alpine AS web
WORKDIR /app
ENV NODE_ENV=production PORT=3100 HOSTNAME=0.0.0.0
COPY --from=build --chown=node:node /repo/apps/web/.next/standalone .
COPY --from=build --chown=node:node /repo/apps/web/.next/static apps/web/.next/static
COPY --from=build --chown=node:node /repo/apps/web/public apps/web/public
USER node
EXPOSE 3100
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s CMD wget -qO /dev/null http://127.0.0.1:3100/fr || exit 1
CMD ["node", "apps/web/server.js"]
