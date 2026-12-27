# Two images from one build: --target api, --target web
FROM node:24-alpine AS build
WORKDIR /repo
ENV NEXT_TELEMETRY_DISABLED=1 BUILD_STANDALONE=1
RUN corepack enable
COPY . .
RUN pnpm install --frozen-lockfile
RUN pnpm build
RUN pnpm --filter @dowr/api deploy --prod --legacy --ignore-scripts /out/api

FROM node:24-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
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
USER node
EXPOSE 3100
HEALTHCHECK --interval=10s --timeout=5s --start-period=20s CMD wget -qO /dev/null http://127.0.0.1:3100/fr || exit 1
CMD ["node", "apps/web/server.js"]
