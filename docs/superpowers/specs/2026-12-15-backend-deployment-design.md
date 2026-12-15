# Backend Deployment — CI (Nx) → GHCR → EC2 Compose

**Date:** 2026-12-15
**Status:** Approved
**Scope:** Backend only (api-gateway + 4 TCP workers + Postgres)

## Intent and why

Demo deployment of the MDMS backend on a single AWS EC2 t3.small with Docker and Nginx, paid from a ~$50 AWS credit. Builds run in GitHub Actions with Nx; the instance only runs containers. Frontends are out of scope for now.

## Goals

- Reproducible deploys triggered by push to `main` (plus manual dispatch)
- Each backend service isolated in its own container; gateway HTTP on `:3000` proxied by Nginx
- Secrets stay out of the repo and out of images
- Monthly cost ≈ $19–20 so the credit lasts the demo period

## Non-goals

- Frontend deployment, TLS/domain, monitoring/alerting, autoscaling, multi-environment, DB backups
- Nx Cloud / distributed task execution
- Per-service instances or orchestration (ECS/EKS)

## Anti-goals (failure even if it "works")

- Building images on the t3.small
- Exposing workers, Postgres, or gateway directly to the internet
- Secrets committed to the repo or baked into images
- Monthly cost that exhausts the credit before the demo period

## Constraints

- AWS account with ~$50 credit; t3.small ≈ $15/mo + EBS + public IPv4 ≈ $19–20/mo
- t3.small: 2 vCPU / 2 GB — runtime only, no builds
- GitHub repo: `khantnyeinzaw03/mdms`
- NestJS monorepo via Nx; pnpm workspace; Drizzle migrations in `packages/db/migrations`

## Approaches considered

1. **Build on the box** (git pull + `docker compose build`) — simplest, but slow deploys and heavy on 2 GB; rejected: CI-driven builds with Nx preferred.
2. **CI builds with Nx → GHCR → EC2 pulls** — chosen.
3. **Instance-per-service** — rejected: ~$70–75/mo (6 VMs + IPv4s or NAT), exhausts credit in ~3 weeks; also not representative of real-world practice (container-per-service on shared hosts is).
4. **Five separate images** — rejected for the demo: duplicates `node_modules`, slower CI; one image with five commands gives the same runtime isolation.
5. **Nx Cloud** — rejected for now: orthogonal to CI, adds account/token for no meaningful gain at this size; easy to add later.

## Design

### Pipeline (GitHub Actions, on push to `main` + `workflow_dispatch`)

1. Checkout; set up Node 22 + pnpm (Corepack, version pinned via `packageManager`)
2. Restore `.nx/cache` with `actions/cache`; `NX_DAEMON=false`
3. `pnpm nx run-many -t build -p tag:scope:backend` (builds `@mdms/shared` and `@mdms/db` first via `^build`)
4. `docker build` one image; push `ghcr.io/khantnyeinzaw03/mdms-backend:<sha>` and `:latest` (permissions: `packages: write`)
5. SSH to EC2: `git pull` in `/opt/mdms`; `docker compose -f docker-compose.prod.yml pull`; `up -d`; `run --rm migrate`

### Image (single multi-stage Dockerfile)

- Builder: `node:22-alpine` + Corepack/pnpm; install workspace; Nx backend build
- Runtime: `node:22-alpine`; carries `dist/apps/*`, workspace `node_modules` (preserves `@mdms/*` links), `packages/db/migrations`, `drizzle.config.ts`, package manifests
- Per-service commands override `CMD`; no process supervisor

### Compose (`docker-compose.prod.yml` on the instance)

- `postgres:16-alpine`, named volume, healthcheck, not published
- gateway: `node dist/apps/api-gateway/main.js`, published `127.0.0.1:3000:3000`, depends on Postgres healthy
- ingestion / public-tracking / delivery-tracking / notification: respective mains, internal network only (`:3001–:3004`)
- migrate: same image, `pnpm db:migrate`, one-off (`run --rm`)
- `env_file: /opt/mdms/.env` — `DATABASE_URL` (postgres service), `JWT_SECRET`, `*_SERVICE_HOST` = compose service names, `*_SERVICE_PORT`
- `restart: unless-stopped`; healthchecks where cheap

### Host (EC2)

- Nginx: proxy `/api/` → `127.0.0.1:3000`, HTTP only for now
- Security group: 22 from admin IP, 80 from anywhere; nothing else
- One-time: `docker login ghcr.io` with a PAT (`read:packages`)
- Repo clone at `/opt/mdms` for compose/nginx files; `.env` created manually

## Decisions made by the human partner

- CI-built images, not build-on-box
- Backend only; frontends later
- Nx in CI; no Nx Cloud for now
- Single instance, container-per-service

## Left to the builder

- Exact Dockerfile layers, `.dockerignore`, workflow YAML, compose healthcheck details
- Nginx location/rewrite details for `/api`
- Migration job wiring (drizzle-kit availability in runtime image)
- README deploy/runbook section
- `packageManager` field addition
