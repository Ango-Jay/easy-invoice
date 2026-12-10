# EasyFast Invoice

Full-stack TypeScript invoicing app in an [Nx](https://nx.dev) monorepo, using pnpm workspaces.

## Layout

| Path                     | Project        | What it is                                    |
| ------------------------ | -------------- | --------------------------------------------- |
| `apps/api`               | `api`          | NestJS backend, served under `/api`           |
| `apps/web`               | `web`          | Next.js frontend (App Router)                 |
| `packages/shared-types`  | `shared-types` | Types shared by both apps (`@easyfast-invoice/shared-types`) |

## Getting started

```sh
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env

pnpm dev          # api on :3333, web on :3000
```

The web app proxies `/api/*` to the API (see `apps/web/next.config.js`), so the browser only ever talks to one origin.

Endpoints so far:

- `GET /api/health`
- `GET /api/invoices` (stub, returns `[]`)

## Common commands

```sh
pnpm dev:api      # nx serve api
pnpm dev:web      # nx dev web
pnpm build        # build everything
pnpm test         # jest across all projects
pnpm lint
pnpm typecheck
pnpm graph        # visualise the project graph

pnpm nx affected -t test   # only what your changes touched
```

## Adding code

```sh
pnpm nx g @nx/nest:resource --path=apps/api/src/app/customers/customers   # Nest resource
pnpm nx g @nx/js:library --directory=packages/<name>                       # shared lib
```
