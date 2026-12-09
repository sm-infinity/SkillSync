FROM oven/bun:1.3.14 AS build
WORKDIR /workspace
COPY package.json bun.lock turbo.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/agent/package.json ./apps/agent/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages ./packages
RUN bun install --frozen-lockfile
COPY apps/api ./apps/api
RUN bun run --filter api build

FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=build /workspace/node_modules ./node_modules
COPY --from=build /workspace/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /workspace/apps/api/package.json ./apps/api/package.json
COPY --from=build /workspace/apps/api/dist ./apps/api/dist
EXPOSE 4000
CMD ["node", "apps/api/dist/src/server.js"]
