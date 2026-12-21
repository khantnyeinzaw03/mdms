# MDMS — Mini Delivery Management System

pnpm monorepo (`pnpm-workspace.yaml`): NestJS services in `apps/*`, shared libraries in `packages/*`, and frontend apps `admin-pwa` (Next.js) and `public-pwa` (Vite + React).

## Prerequisites

- Node.js 22+
- pnpm 9+
- Docker (for Postgres)

## Setup

```bash
pnpm install
cp .env.example .env
docker compose up -d --wait   # wait until Postgres is healthy before migrate
pnpm build:packages
pnpm db:migrate
```

## Port / host map

Copy from `.env.example`. Names must match `AppClientsModule` and each worker `main.ts` (use `PUBLIC_TRACKING_*`, not a legacy `TRACKING_*` prefix).

| Process                     | Role               | Default                                                  |
| --------------------------- | ------------------ | -------------------------------------------------------- |
| `api-gateway`               | HTTP edge for PWAs | `PORT=3000`                                              |
| `ingestion-service`         | TCP worker         | `INGESTION_SERVICE_HOST/PORT` → `127.0.0.1:3001`         |
| `public-tracking-service`   | TCP worker         | `PUBLIC_TRACKING_SERVICE_HOST/PORT` → `127.0.0.1:3002`   |
| `delivery-tracking-service` | TCP worker         | `DELIVERY_TRACKING_SERVICE_HOST/PORT` → `127.0.0.1:3003` |
| `notification-service`      | TCP worker         | `NOTIFICATION_SERVICE_HOST/PORT` → `127.0.0.1:3004`      |

- Gateway **clients** dial `*_SERVICE_HOST` (default `127.0.0.1`).
- Workers **bind** `0.0.0.0` so IPv4 localhost connections succeed.

## Develop

### Backend (gateway + TCP workers)

Workers must be running before gateway health checks (`/health/*`) succeed.

```bash
# Option A — one terminal for all TCP workers, another for the gateway
pnpm dev:workers   # ingestion :3001, public-tracking :3002, delivery-tracking :3003, notification :3004
pnpm dev:api       # HTTP http://localhost:3000

# Option B — individual processes
pnpm dev:ingestion
pnpm dev:public-tracking
pnpm dev:delivery-tracking
pnpm dev:notification
pnpm dev:api
```

Smoke (with workers up):

```bash
curl http://localhost:3000/health/ingestion
curl http://localhost:3000/health/public-tracking
curl http://localhost:3000/health/delivery-tracking
curl http://localhost:3000/health/notification
```

### Frontends

```bash
pnpm dev:admin    # http://localhost:5173
pnpm dev:public   # http://localhost:5174
```

`admin-pwa` is a clean Next.js skeleton intended for independent Vercel
deployment. See [apps/admin-pwa/README.md](./apps/admin-pwa/README.md).

## Workspace layout

| Path                             | Role                                                 |
| -------------------------------- | ---------------------------------------------------- |
| `apps/api-gateway`               | HTTP edge + JWT; TCP client to workers               |
| `apps/ingestion-service`         | TCP — order ingestion                                |
| `apps/public-tracking-service`   | TCP — public track lookup                            |
| `apps/delivery-tracking-service` | TCP — status / barcode tracking                      |
| `apps/notification-service`      | TCP — SMS/push notifications                         |
| `apps/admin-pwa`                 | Next.js admin frontend skeleton                      |
| `apps/public-pwa`                | Rider + customer PWA shell                           |
| `packages/shared`                | Shared enums/types/message patterns (`@mdms/shared`) |
| `packages/db`                    | Drizzle schema + client (`@mdms/db`)                 |

See `REQUIREMENTS.md` for product requirements.

## Deploy (backend)

Demo deployment: GitHub Actions builds the backend with Nx, pushes one image to GHCR, and deploys it to a single EC2 instance via Docker Compose behind Nginx. Frontends are not deployed yet.

### One-time host setup

On the EC2 instance (with Docker + Compose plugin, Nginx, and git installed):

```bash
sudo mkdir -p /opt/mdms && sudo chown "$USER":"$USER" /opt/mdms
git clone https://github.com/khantnyeinzaw03/mdms.git /opt/mdms
cd /opt/mdms
cp .env.production.example .env
# edit .env: set JWT_SECRET and POSTGRES_PASSWORD (update DATABASE_URL to match)
sudo rm -f /etc/nginx/sites-enabled/default
sudo cp deploy/nginx/mdms.conf /etc/nginx/conf.d/default.conf
sudo nginx -t && sudo systemctl reload nginx
docker login ghcr.io -u <github-user>   # PAT with read:packages
```

### Security group

Inbound: `22` from your admin IP only, `80` from anywhere. Nothing else — workers (`3001–3004`), Postgres (`5432`), and the gateway (`3000`) are not exposed; the gateway is published on `127.0.0.1:3000` only.

### GitHub secrets

Set these as Actions secrets in the repository:

- `EC2_HOST` — instance public IP or DNS
- `EC2_USER` — SSH user (e.g. `ubuntu` or `ec2-user`)
- `EC2_SSH_KEY` — private key of a dedicated deploy keypair whose public key is in `~/.ssh/authorized_keys` on the box

### Deploy flow

Push to `main` (or run the **Deploy backend** workflow manually). Actions builds with Nx, pushes `ghcr.io/khantnyeinzaw03/mdms-backend:<sha>` and `:latest`, then over SSH runs `git pull`, `docker compose -f docker-compose.prod.yml pull`, the one-off `migrate` service, and `docker compose -f docker-compose.prod.yml up -d`.

### Rollback

Rollback reverts application code only — Drizzle migrations are forward-only and are not rolled back.

Pin the previous SHA in `/opt/mdms/.env`:

```
IMAGE=ghcr.io/khantnyeinzaw03/mdms-backend:<previous-sha>
```

then:

```bash
cd /opt/mdms
docker compose -f docker-compose.prod.yml pull && docker compose -f docker-compose.prod.yml up -d
```

Remove (or comment out) the `IMAGE=` line once you are back on a good release — otherwise later deploys keep running the pinned image.

### Health check from outside

```bash
curl http://<ec2-ip>/api/health/ingestion
```

### Cost note

t3.small (~$15/mo) + EBS + public IPv4 ≈ $19–20/mo against the AWS credit. Stop the instance when not demoing.
