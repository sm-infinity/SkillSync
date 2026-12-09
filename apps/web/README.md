# SkillSync web app

The Next.js App Router application is the candidate-facing interface. It uses Clerk for sign-in, TanStack Query for API state, and LiveKit's browser client for voice interview rooms.

## Run locally

From the repository root, install dependencies and start PostgreSQL and Redis:

```sh
bun install
docker compose up -d postgres redis
```

Copy `apps/web/.env.example` to `apps/web/.env.local`, set the Clerk publishable key for the same Clerk application configured in `apps/api/.env`, then start the workspace with `bun dev`. The web app listens on port 3000 and the API on port 4000. The API must be configured and running for authenticated product pages.

## Configuration

`NEXT_PUBLIC_API_URL` selects the API origin and defaults to `http://localhost:4000`. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` must match the API's Clerk instance. The corresponding `CLERK_SECRET_KEY` belongs only in the API environment. Never put server secrets in a `NEXT_PUBLIC_` variable.

## Checks and deployment

Run workspace checks from the root with `bun run check-types` and `bun run build`. Deploy this app from `apps/web` on a Next.js-compatible host, configure the production API URL and Clerk publishable key at build/runtime as required by the host, and allow the web origin in the API's Clerk authorized parties and storage CORS configuration. See [deployment](../../docs/deployment.md) and [environment configuration](../../docs/environment-configuration.md).
