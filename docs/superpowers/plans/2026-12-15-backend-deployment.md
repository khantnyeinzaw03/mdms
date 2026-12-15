# Backend Deployment Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deploy the MDMS backend (api-gateway + four TCP workers + Postgres) to a single EC2 instance via GitHub Actions: Nx builds, one Docker image goes to GHCR, Compose runs one container per service behind Nginx.

**Architecture:** CI builds all five Nest apps with Nx into `dist/apps/*` and packages them with the workspace `node_modules` into one runtime image. Compose runs five containers from that image (different `node` commands), a one-off Drizzle migration job, and Postgres. Nginx proxies `/api/` to the gateway bound on `127.0.0.1:3000`.

**Tech Stack:** GitHub Actions, Nx 24, pnpm 12.21.0, Node 22, Docker + Compose, Postgres 16, Drizzle Kit, Nginx, EC2 t3.small

**Spec:** `docs/superpowers/specs/2026-12-15-backend-deployment-design.md`

## Global Constraints

- Node **22** everywhere in CI/Docker (`node:22-alpine`); local Node 26 is fine for editing but not the build target.
- pnpm **12.21.0**, pinned via a top-level `packageManager` field.
- Backend only: `api-gateway`, `ingestion-service`, `public-tracking-service`, `delivery-tracking-service`, `notification-service`. Do not touch `admin-pwa`, `public-pwa`.
- Image name: `ghcr.io/khantnyeinzaw03/mdms-backend`; deploy tag `:latest`, unique tag = git SHA.
- Never commit `.env` or secrets; only `.env.production.example`.
- Network exposure: only 22 (admin IP) and 80 public. Gateway published **`127.0.0.1:3000` only**. Workers `3001–3004` and Postgres `5432` unpublished.
- No Nx Cloud, no frontends, no TLS/domain, no orchestration service (ECS/EKS).

## Review Focus

- **Workspace packages at runtime:** webpack keeps `@mdms/db` and `@mdms/shared` as runtime `require`s; if the image lacks workspace `node_modules` links or `packages/*/dist`, every service crashes on boot. Pinned by Task 1 step 7.
- **Migration ordering:** deploy must run `migrate` to success _before_ `up -d`; otherwise services race an empty schema. Pinned by Task 2 smoke test and Task 5 script order.
- **Worker host wiring:** `*_SERVICE_HOST` must be compose service names, never `127.0.0.1`; a mismatch leaves gateway `/health/*` hanging. Pinned by Task 2 smoke curls.
- **Secret leakage:** `.env` must be dockerignored and runtime-only; no secret in the image or repo. Pinned by Task 1 `.dockerignore` and Task 4 runbook.
- **GHCR auth on the box:** pulls fail until a one-time `docker login`; first live run fails loudly if skipped. Pinned by Task 4 runbook.

---

### Task 1: Pin pnpm and add Docker image

**Files:**

- Modify: `package.json`
- Create: `.dockerignore`
- Create: `Dockerfile`

**Interfaces:**

- Produces: image `mdms-backend:dev` with `/app` layout — `dist/apps/<app>/main.js` for all five apps, workspace `node_modules`, built `packages/*/dist`, `packages/db/migrations`, `drizzle.config.ts`. Runtime command per service is `node dist/apps/<app>/main.js`.

- [ ] **Step 1: Add the `packageManager` field to `package.json`**

```json
"packageManager": "pnpm@12.21.0"
```

Place it top-level next to `"private": true`.

- [ ] **Step 2: Verify Corepack can read the pin**

Run: `node -e "console.log(require('./package.json').packageManager)"`
Expected: `pnpm@12.21.0`

- [ ] **Step 3: Create `.dockerignore`**

```
.git
.husky
.nx
.github
node_modules
**/node_modules
dist
**/dist
coverage
*.log
.env
.env.*
.DS_Store
```

- [ ] **Step 4: Create `Dockerfile`**

```dockerfile
FROM node:22-alpine AS builder
ENV HUSKY=0
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/admin-pwa/package.json apps/admin-pwa/package.json
COPY apps/public-pwa/package.json apps/public-pwa/package.json
COPY packages/shared/package.json packages/shared/package.json
COPY packages/db/package.json packages/db/package.json
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm nx run-many -t build -p tag:scope:backend

FROM node:22-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/packages ./packages
COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/drizzle.config.ts ./drizzle.config.ts
CMD ["node", "dist/apps/api-gateway/main.js"]
```

The full `packages/` copy preserves the `node_modules/@mdms/* → packages/*` symlinks and carries `packages/db/migrations` plus the built package `dist`s.

- [ ] **Step 5: Build the image**

Run: `docker build -t mdms-backend:dev .`
Expected: build succeeds; last line names `mdms-backend:dev`.

- [ ] **Step 6: Verify all five builds are in the image**

Run: `docker run --rm mdms-backend:dev ls dist/apps`
Expected: `api-gateway`, `delivery-tracking-service`, `ingestion-service`, `notification-service`, `public-tracking-service`

- [ ] **Step 7: Verify workspace packages resolve at runtime**

Run: `docker run --rm mdms-backend:dev node -e "console.log(require.resolve('@mdms/shared'), require.resolve('@mdms/db'))"`
Expected: two absolute paths under `/app/node_modules/@mdms/...`

- [ ] **Step 8: Commit**

```bash
git add package.json .dockerignore Dockerfile
git commit -m "build: add backend Docker image and pin pnpm"
```

---

### Task 2: Production Compose file, env template, and local smoke test

**Files:**

- Create: `docker-compose.prod.yml`
- Create: `.env.production.example`

**Interfaces:**

- Consumes: image `mdms-backend:dev` from Task 1 (`IMAGE` env overrides tag).
- Produces: compose services `postgres`, `migrate`, `api-gateway` (host `127.0.0.1:3000`), `ingestion-service`, `public-tracking-service`, `delivery-tracking-service`, `notification-service`; volume `mdms_pg_data`; env var contract used by Task 4/5.

- [ ] **Step 1: Create `.env.production.example`**

```
# Copy to /opt/mdms/.env on EC2. Never commit the real file.
DATABASE_URL=postgresql://mdms:mdms@postgres:5432/mdms
JWT_SECRET=change-me
POSTGRES_USER=mdms
POSTGRES_PASSWORD=mdms
POSTGRES_DB=mdms

INGESTION_SERVICE_HOST=ingestion-service
INGESTION_SERVICE_PORT=3001
PUBLIC_TRACKING_SERVICE_HOST=public-tracking-service
PUBLIC_TRACKING_SERVICE_PORT=3002
DELIVERY_TRACKING_SERVICE_HOST=delivery-tracking-service
DELIVERY_TRACKING_SERVICE_PORT=3003
NOTIFICATION_SERVICE_HOST=notification-service
NOTIFICATION_SERVICE_PORT=3004

# Optional rollback pin; defaults to :latest
# IMAGE=ghcr.io/khantnyeinzaw03/mdms-backend:<sha>
```

If `POSTGRES_PASSWORD` is changed, `DATABASE_URL` must change to match.

- [ ] **Step 2: Create `docker-compose.prod.yml`**

```yaml
x-backend: &backend
  image: ${IMAGE:-ghcr.io/khantnyeinzaw03/mdms-backend:latest}
  env_file: .env
  restart: unless-stopped

services:
  postgres:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER:-mdms}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:-mdms}
      POSTGRES_DB: ${POSTGRES_DB:-mdms}
    volumes:
      - mdms_pg_data:/var/lib/postgresql/data
    healthcheck:
      test:
        [
          'CMD-SHELL',
          'pg_isready -U ${POSTGRES_USER:-mdms} -d ${POSTGRES_DB:-mdms}',
        ]
      interval: 5s
      timeout: 5s
      retries: 10

  migrate:
    <<: *backend
    command: ['node_modules/.bin/drizzle-kit', 'migrate']
    restart: 'no'
    depends_on:
      postgres:
        condition: service_healthy

  api-gateway:
    <<: *backend
    command: ['node', 'dist/apps/api-gateway/main.js']
    ports:
      - '127.0.0.1:3000:3000'
    depends_on:
      postgres:
        condition: service_healthy

  ingestion-service:
    <<: *backend
    command: ['node', 'dist/apps/ingestion-service/main.js']

  public-tracking-service:
    <<: *backend
    command: ['node', 'dist/apps/public-tracking-service/main.js']

  delivery-tracking-service:
    <<: *backend
    command: ['node', 'dist/apps/delivery-tracking-service/main.js']

  notification-service:
    <<: *backend
    command: ['node', 'dist/apps/notification-service/main.js']

volumes:
  mdms_pg_data:
```

Workers need no `ports:` — the gateway reaches them by service name on the compose network.

- [ ] **Step 3: Validate compose syntax**

Run: `docker compose -f docker-compose.prod.yml config`
Expected: exit 0, resolved YAML listing all seven services and the volume.

- [ ] **Step 4: Local smoke test — Postgres and migrations**

```bash
cp .env.production.example .env
IMAGE=mdms-backend:dev docker compose -f docker-compose.prod.yml up -d postgres
docker compose -f docker-compose.prod.yml ps   # postgres healthy
IMAGE=mdms-backend:dev docker compose -f docker-compose.prod.yml run --rm migrate
```

Expected: migrate exits 0 and logs applied migrations. Verify tables:
`docker compose -f docker-compose.prod.yml exec postgres psql -U mdms -d mdms -c '\dt'` → `users`, `riders`, `orders`, `status_logs`.

- [ ] **Step 5: Local smoke test — full stack and health wiring**

```bash
IMAGE=mdms-backend:dev docker compose -f docker-compose.prod.yml up -d
curl -fsS http://127.0.0.1:3000/health/ingestion
curl -fsS http://127.0.0.1:3000/health/public-tracking
curl -fsS http://127.0.0.1:3000/health/delivery-tracking
curl -fsS http://127.0.0.1:3000/health/notification
docker compose -f docker-compose.prod.yml down -v
```

Expected: four HTTP 200 responses (PING payloads). If any hangs, the matching `*_SERVICE_HOST` value is wrong — it must be the compose service name.

- [ ] **Step 6: Remove the local `.env` copy (it is gitignored, but keep the tree clean)**

Run: `rm .env`
(Skip if you keep a dev `.env` for local work; it is gitignored either way.)

- [ ] **Step 7: Commit**

```bash
git add docker-compose.prod.yml .env.production.example
git commit -m "build: add production compose and env template"
```

---

### Task 3: Nginx reverse proxy config

**Files:**

- Create: `deploy/nginx/mdms.conf`

**Interfaces:**

- Consumes: gateway on `127.0.0.1:3000`.
- Produces: port 80 server block; `/api/<path>` → gateway `/<path>` (prefix stripped); other paths return 404 (frontends come later). End-to-end prefix verification happens on the box in Task 5 Step 5 (Docker Desktop on macOS cannot emulate the host-network hop reliably).

- [ ] **Step 1: Create `deploy/nginx/mdms.conf`**

```nginx
server {
    listen 80;
    server_name _;

    location /api/ {
        proxy_pass http://127.0.0.1:3000/;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

- [ ] **Step 2: Validate the config syntax**

Run: `docker run --rm -v "$PWD/deploy/nginx/mdms.conf:/etc/nginx/conf.d/default.conf:ro" nginx:alpine nginx -t`
Expected: `syntax is ok` and `test is successful`.

- [ ] **Step 3: Commit**

```bash
git add deploy/nginx/mdms.conf
git commit -m "build: add nginx reverse proxy config"
```

---

### Task 4: Deploy runbook in README

**Files:**

- Modify: `README.md`

**Interfaces:**

- Consumes: files and names from Tasks 1–3.
- Produces: documented one-time host setup and GitHub secrets used by Task 5.

- [ ] **Step 1: Add a `## Deploy` section to `README.md` covering, in this order:**

1. **One-time host setup:** Docker + compose plugin, Nginx, git; clone repo to `/opt/mdms`; copy `.env.production.example` to `/opt/mdms/.env` and set `JWT_SECRET`/`POSTGRES_PASSWORD`; install `deploy/nginx/mdms.conf` as `/etc/nginx/conf.d/default.conf`, run `nginx -t`, reload; `docker login ghcr.io -u <github-user>` with a PAT holding `read:packages`.
2. **Security group:** inbound 22 from admin IP only, 80 from anywhere, nothing else.
3. **GitHub secrets:** `EC2_HOST`, `EC2_USER`, `EC2_SSH_KEY` (private key of a dedicated deploy keypair whose public key is in `~/.ssh/authorized_keys` on the box).
4. **Deploy flow:** push to `main` → Actions builds, pushes `mdms-backend:<sha>` + `:latest` → SSH pull → migrate → `up -d`.
5. **Rollback:** set `IMAGE=ghcr.io/khantnyeinzaw03/mdms-backend:<previous-sha>` in `/opt/mdms/.env`, then `docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d`.
6. **Health check from outside:** `curl http://<ec2-ip>/api/health/ingestion`.
7. **Cost note:** t3.small + EBS + public IPv4 ≈ $19–20/mo against the credit; stop the instance when idle.

- [ ] **Step 2: Verify the section matches reality**

Run: `grep -n "EC2_HOST\|docker login ghcr.io\|deploy/nginx/mdms.conf\|/opt/mdms" README.md`
Expected: each name appears with the exact spelling used in Tasks 3–5.

- [ ] **Step 3: Commit**

```bash
git add README.md
git commit -m "docs: add backend deploy runbook"
```

---

### Task 5: GitHub Actions workflow and first live deploy

**Files:**

- Create: `.github/workflows/deploy-backend.yml`

**Interfaces:**

- Consumes: `packageManager` pin (Task 1), `Dockerfile` (Task 1), `docker-compose.prod.yml` (Task 2), secrets `EC2_HOST`/`EC2_USER`/`EC2_SSH_KEY` and `/opt/mdms/.env` (Task 4).
- Produces: image `ghcr.io/khantnyeinzaw03/mdms-backend:<github.sha>` + `:latest`; deployed revision on `main`.

- [ ] **Step 1: Create `.github/workflows/deploy-backend.yml`**

```yaml
name: Deploy backend

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  packages: write

env:
  IMAGE: ghcr.io/${{ github.repository_owner }}/mdms-backend
  NX_DAEMON: 'false'

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: pnpm
      - uses: actions/cache@v4
        with:
          path: .nx/cache
          key: nx-${{ runner.os }}-${{ hashFiles('pnpm-lock.yaml') }}-${{ github.sha }}
          restore-keys: |
            nx-${{ runner.os }}-${{ hashFiles('pnpm-lock.yaml') }}-
      - run: pnpm install --frozen-lockfile
      - run: pnpm nx run-many -t build -p tag:scope:backend
      - uses: docker/setup-buildx-action@v3
      - uses: docker/login-action@v3
        with:
          registry: ghcr.io
          username: ${{ github.actor }}
          password: ${{ secrets.GITHUB_TOKEN }}
      - uses: docker/build-push-action@v6
        with:
          context: .
          push: true
          tags: |
            ${{ env.IMAGE }}:${{ github.sha }}
            ${{ env.IMAGE }}:latest
          cache-from: type=gha
          cache-to: type=gha,mode=max
      - name: Deploy over SSH
        uses: appleboy/ssh-action@v1
        with:
          host: ${{ secrets.EC2_HOST }}
          username: ${{ secrets.EC2_USER }}
          key: ${{ secrets.EC2_SSH_KEY }}
          script: |
            set -e
            cd /opt/mdms
            git pull --ff-only
            docker compose -f docker-compose.prod.yml pull
            docker compose -f docker-compose.prod.yml run --rm migrate
            docker compose -f docker-compose.prod.yml up -d --remove-orphans
```

`pnpm/action-setup@v4` reads the version from `packageManager` — no version input needed.

The standalone Nx build step is a fast-fail gate (a few seconds with the cache when nothing changed); the Docker builder stage re-runs the build inside the image so the image stays reproducible from a clean checkout.

- [ ] **Step 2: Lint the workflow**

Run: `docker run --rm -v "$PWD":/repo -w /repo rhysd/actionlint:latest`
Expected: no output, exit 0.

- [ ] **Step 3: Commit and push the branch**

```bash
git add .github/workflows/deploy-backend.yml
git commit -m "ci: build and deploy backend to EC2"
git push
```

- [ ] **Step 4: First live deploy (after Task 4 one-time setup is done)**

Merge to `main` (or run `gh workflow run deploy-backend.yml` from the default branch once merged), then:

Run: `gh run watch "$(gh run list --workflow=deploy-backend.yml --limit 1 --json databaseId --jq '.[0].databaseId')" --exit-status`
Expected: run succeeds; job logs end with compose `up -d` output.

- [ ] **Step 5: Verify the deployed stack**

```bash
ssh <EC2_USER>@<EC2_HOST> 'cd /opt/mdms && docker compose -f docker-compose.prod.yml ps'
curl -fsS "http://<EC2_HOST>/api/health/ingestion"
```

Expected: six long-running services `running` (the one-off `migrate` service is not listed), and the health endpoint returns a PING payload through Nginx with `/api` stripped.

- [ ] **Step 6: Commit any README corrections discovered during the first deploy**

```bash
git add README.md
git commit -m "docs: correct deploy runbook after first live run"
```

(Skip if nothing needed correcting.)

---

## Self-Review Notes

- **Spec coverage:** pipeline → Task 5; one image/five services → Tasks 1–2; Postgres container → Task 2; migration job → Tasks 2 and 5; Nginx `/api` → Task 3; secrets/security group/GHCR login/rollback/cost → Task 4; backend-only and no-Nx-Cloud constraints → Global Constraints.
- **Deliberate omissions:** TLS (spec non-goal), frontends (non-goal), monitoring (non-goal), pinned action SHAs (demo; tags acceptable).
- **Verification style:** infra has no unit tests; each task's verification is a command with a checkable result, and the first live deploy is Task 5's end-to-end test.
