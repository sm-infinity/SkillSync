FROM oven/bun:1.3.14 AS build
WORKDIR /workspace
COPY package.json bun.lock turbo.json ./
COPY apps/api/package.json ./apps/api/package.json
COPY apps/agent/package.json ./apps/agent/package.json
COPY apps/web/package.json ./apps/web/package.json
COPY packages ./packages
RUN bun install --frozen-lockfile
COPY apps/agent ./apps/agent
RUN bun run --filter @skillsync/agent build

FROM node:24-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app/apps/agent
COPY --from=build /workspace/node_modules /app/node_modules
COPY --from=build /workspace/apps/agent/node_modules ./node_modules
COPY --from=build /workspace/apps/agent/package.json ./package.json
COPY --from=build /workspace/apps/agent/dist ./dist
CMD ["node", "dist/main.js", "start"]
