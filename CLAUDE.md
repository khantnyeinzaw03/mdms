# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Common Commands

**Setup:**

- `pnpm install` - Install dependencies
- `cp .env.example .env` - Copy environment template
- `docker compose up -d` - Start Postgres via Docker
- `pnpm build:packages` - Build shared libraries (`@mdms/shared`, `@mdms/db`)
- `pnpm db:migrate` - Run Drizzle migrations

**Development:**

- `pnpm dev:api` - Run api-gateway HTTP edge (http://localhost:3000)
- `pnpm dev:workers` - Run all TCP workers (ports 3001–3004)
- `pnpm dev:backend` - Run workers + api-gateway together
- `pnpm dev:ingestion` / `dev:public-tracking` / `dev:delivery-tracking` / `dev:notification` - Individual TCP workers
- `pnpm dev:admin` - Run admin-pwa dev server (http://localhost:5173)
- `pnpm dev:public` - Run public-pwa dev server (http://localhost:5174)
- `pnpm run start:debug` - Run api-gateway with debugger enabled
- `pnpm run start:prod` - Run production build (requires build first)

**Ports:** See `.env.example` / README — gateway `:3000`; workers use `INGESTION_*` `:3001`, `PUBLIC_TRACKING_*` `:3002`, `DELIVERY_TRACKING_*` `:3003`, `NOTIFICATION_*` `:3004` (not a legacy `TRACKING_*` name).

**Build:**

- `pnpm run build` - Build packages + api-gateway
- `pnpm build:packages` - Build `@mdms/shared` and `@mdms/db`
- `pnpm build:frontends` - Build admin-pwa and public-pwa
- `pnpm run build:all` - Build all packages and Nest services

**Lint & Format:**

- `pnpm run lint` - Run ESLint with auto-fix
- `pnpm run format` - Run Prettier on source files

**Testing:**

- `pnpm run test` - Run unit tests (Jest)
- `pnpm run test:watch` - Run tests in watch mode
- `pnpm run test:cov` - Run tests with coverage
- `pnpm run test:e2e` - Run end-to-end tests
- `pnpm run test:debug` - Debug tests with Node inspector

**Database:**

- `pnpm db:generate` - Generate Drizzle migrations
- `pnpm db:migrate` - Apply migrations
- `pnpm db:studio` - Open Drizzle Studio

## Architecture

This is a **pnpm monorepo** with NestJS backend services and React PWAs.

**Workspace layout** (see `pnpm-workspace.yaml`):

- `apps/api-gateway` - HTTP edge (JWT + TCP clients to workers)
- `apps/ingestion-service` - TCP order ingestion (`INGESTION_SERVICE_*` :3001)
- `apps/public-tracking-service` - TCP public track (`PUBLIC_TRACKING_SERVICE_*` :3002)
- `apps/delivery-tracking-service` - TCP status tracking (`DELIVERY_TRACKING_SERVICE_*` :3003)
- `apps/notification-service` - TCP notifications (`NOTIFICATION_SERVICE_*` :3004)
- `apps/admin-pwa` - Admin React dashboard
- `apps/public-pwa` - Rider + customer PWA shell
- `packages/shared` - Shared enums/types/message patterns (`@mdms/shared`)
- `packages/db` - Drizzle schema + client (`@mdms/db`)

**Entry Point:** `apps/api-gateway/src/main.ts` - HTTP on `PORT` (default 3000). Domain apps are TCP microservices; see README port map.

**Module Structure:** Each Nest app follows the NestJS modular architecture:

- Controllers handle HTTP requests
- Services contain business logic
- Modules organize related components

**Configuration:**

- `nest-cli.json` - NestJS CLI configuration with monorepo projects
- `pnpm-workspace.yaml` - pnpm workspace package paths
- `tsconfig.json` - TypeScript config with `ES2023` target and decorator support
- `eslint.config.mjs` - ESLint with TypeScript-specific rules (allows explicit `any`, warns on floating promises)
- Jest configuration is inline in `package.json`

**Build System:** Uses `@swc/core` for fast compilation (configured via `@nestjs/cli`).

<!-- nx configuration start-->
<!-- Leave the start & end comments to automatically receive updates. -->

## General Guidelines for working with Nx

- For navigating/exploring the workspace, invoke the `nx-workspace` skill first - it has patterns for querying projects, targets, and dependencies
- When running tasks (for example build, lint, test, e2e, etc.), always prefer running the task through `nx` (i.e. `nx run`, `nx run-many`, `nx affected`) instead of using the underlying tooling directly
- Prefix nx commands with the workspace's package manager (e.g., `pnpm nx build`, `npm exec nx test`) - avoids using globally installed CLI
- You have access to the Nx MCP server and its tools, use them to help the user
- For Nx plugin best practices, check `node_modules/@nx/<plugin>/PLUGIN.md`. Not all plugins have this file - proceed without it if unavailable.
- NEVER guess CLI flags - always check nx_docs or `--help` first when unsure

## Scaffolding & Generators

- For scaffolding tasks (creating apps, libs, project structure, setup), ALWAYS invoke the `nx-generate` skill FIRST before exploring or calling MCP tools

## When to use nx_docs

- USE for: advanced config options, unfamiliar flags, migration guides, plugin configuration, edge cases
- DON'T USE for: basic generator syntax (`nx g @nx/react:app`), standard commands, things you already know
- The `nx-generate` skill handles generator discovery internally - don't call nx_docs just to look up generator syntax

<!-- nx configuration end-->
