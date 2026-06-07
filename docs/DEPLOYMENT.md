# Deployment Guide

> Last updated: March 2026

---

## Table of Contents

- [Prerequisites](#prerequisites)
- [Environment Variables](#environment-variables)
- [Local Development](#local-development)
- [Production Build](#production-build)
- [Production Deployment](#production-deployment)
- [Database](#database)
- [File Storage](#file-storage)
- [Process Management](#process-management)
- [Reverse Proxy (Nginx)](#reverse-proxy-nginx)
- [Docker](#docker)
- [Security Checklist](#security-checklist)
- [Monitoring](#monitoring)
- [Troubleshooting](#troubleshooting)

---

## Prerequisites

| Requirement | Version |
|-------------|---------|
| Node.js | 18+ (LTS recommended) |
| pnpm / npm | 9+ / 10+ |
| PostgreSQL | 16+ for production |
| Redis | 7+ for production |
| S3-compatible object storage | Required in production |
| OS | Linux, macOS, or Windows |

Local development can run with embedded SQLite and local uploads. Production should use PostgreSQL, Redis, S3-compatible storage, SMTP, Stripe, and Sentry.

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `5000` | Server listening port |
| `NODE_ENV` | No | `development` | Set to `production` for prod builds |
| `JWT_SECRET` | **Yes (prod)** | Hardcoded dev value | Secret for signing JWTs — **must override in production** |
| `SESSION_SECRET` | **Yes (prod)** | Hardcoded dev value | Secret for session signing |
| `DB_CLIENT` | **Yes (prod)** | `sqlite3` | Must be `pg` in production |
| `PG_CONNECTION_STRING` | **Yes (prod)** | — | PostgreSQL connection string |
| `REDIS_URL` | **Yes (prod)** | `redis://localhost:6379` | Redis for fanout, queues, rate limits, and sessions |
| `STORAGE_DRIVER` | **Yes (prod)** | `local` | Must be `s3` in production |
| `AWS_S3_BUCKET` | **Yes (prod)** | — | S3 bucket name |
| `AWS_ACCESS_KEY_ID` | **Yes (prod)** | — | S3 access key |
| `AWS_SECRET_ACCESS_KEY` | **Yes (prod)** | — | S3 secret key |
| `SMTP_HOST` | **Yes (prod)** | — | SMTP relay host |
| `SMTP_PORT` | No | `587` | SMTP relay port |
| `SMTP_USER` | Usually | — | SMTP username |
| `SMTP_PASS` | Usually | — | SMTP password |
| `STRIPE_SECRET_KEY` | **Yes (prod)** | — | Stripe secret API key |
| `STRIPE_PUBLISHABLE_KEY` | **Yes (prod)** | — | Stripe publishable key |
| `STRIPE_WEBHOOK_SECRET` | **Yes (prod)** | — | Stripe webhook signing secret |
| `SENTRY_DSN` | **Yes (prod)** | — | Sentry DSN |
| `GEMINI_API_KEY` | No | — | Google Gemini API key for AI Concierge |

| `INDIVIDUAL_RELIGION_ENABLED` | No | `false` | Enables the Religion footer app provider |
| `INDIVIDUAL_RELIGION_PROVIDER_URL` | If enabled | â€” | Base URL for the Religion footer app provider |
| `INDIVIDUAL_RELIGION_PROVIDER_TOKEN` | No | â€” | Bearer token for the Religion provider when required |
| `INDIVIDUAL_RELIGION_PROVIDER_TIMEOUT_MS` | No | `8000` | Request timeout for Religion provider calls |
| `INDIVIDUAL_SPORT_ENABLED` | No | `false` | Enables the Sport footer app provider |
| `INDIVIDUAL_SPORT_PROVIDER_URL` | If enabled | â€” | Base URL for the Sport footer app provider |
| `INDIVIDUAL_SPORT_PROVIDER_TOKEN` | No | â€” | Bearer token for the Sport provider when required |
| `INDIVIDUAL_SPORT_PROVIDER_TIMEOUT_MS` | No | `8000` | Request timeout for Sport provider calls |

> **Warning:** The production runtime now fails fast when PostgreSQL, Redis, S3-compatible storage, SMTP, Stripe, or Sentry are missing.

---

## Local Development

```bash
# 1. Clone the repository
git clone <repo-url>
cd growyourneed

# 2. Install dependencies
pnpm install

# 3. Start development server
pnpm run dev
```

This runs `tsx backend/server.ts` which:
- Starts Express on port 5000
- Mounts Vite dev middleware for HMR
- Can auto-create `school.db` with the full schema on first run when using the local SQLite fallback
- Can seed local demo accounts outside production. Production must keep
  `SEED_DEMO_ACCOUNTS` unset or `false`; raw demo passwords are not published in
  deployment docs.

Visit `http://localhost:5000` to access the app.

### Local Preview Guidance

Use a normal browser tab or the VS Code launch configuration that opens `http://localhost:5000`.

Do not use the generic VS Code **Live Preview** extension for this repo. This application is served by the backend process, and Live Preview can attach to a different local Vite server such as `http://localhost:5173` or `http://localhost:3000`.

Quick sanity checks when preview behavior looks wrong:

- `http://localhost:5000` should load the `EduFlow Pro` app shell.
- `http://localhost:5000/api/health` should return `200 OK`.
- If the preview tab opens `5173` or `3000`, you are looking at a different local app, not the canonical EduFlow runtime.

### Available Scripts

| Script | Command | Description |
|--------|---------|-------------|
| `dev` | `pnpm run dev` | Start dev server with HMR |
| `build` | `pnpm run build` | Vite production build → `dist/` |
| `lint` | `pnpm run lint` | TypeScript type-check (`tsc --noEmit`) |
| `db:migrate` | `pnpm run db:migrate` | Run database migrations |
| `db:rollback` | `pnpm run db:rollback` | Rollback last migration |
| `db:seed` | `pnpm run db:seed` | Seed database with sample data |

---

## Production Build

```bash
# Build the frontend
pnpm run build

# This outputs optimized static files to dist/
```

The Express server in production mode serves the `dist/` folder as static files, so no separate frontend server is needed.

---

## Production Deployment

### Option 1: Direct Node.js

```bash
# Set environment variables
export JWT_SECRET="your-strong-random-secret-here"
export SESSION_SECRET="your-strong-session-secret"
export NODE_ENV="production"
export DB_CLIENT="pg"
export PG_CONNECTION_STRING="postgres://user:pass@db-host:5432/eduflow"
export REDIS_URL="redis://cache-host:6379"
export STORAGE_DRIVER="s3"
export AWS_S3_BUCKET="eduflow-prod"
export AWS_ACCESS_KEY_ID="..."
export AWS_SECRET_ACCESS_KEY="..."
export SMTP_HOST="smtp.example.com"
export SMTP_PORT=587
export SMTP_USER="smtp-user"
export SMTP_PASS="smtp-password"
export STRIPE_SECRET_KEY="sk_live_..."
export STRIPE_PUBLISHABLE_KEY="pk_live_..."
export STRIPE_WEBHOOK_SECRET="whsec_..."
export SENTRY_DSN="https://example.ingest.sentry.io/123"
export GEMINI_API_KEY="your-gemini-key"  # Optional, for AI features
export PORT=5000

# Build
pnpm run build

# Start
node --import tsx backend/server.ts
```

### Option 2: Process Manager (PM2)

```bash
# Install PM2 globally
npm install -g pm2

# Start with PM2
pm2 start backend/server.ts --interpreter tsx --name eduflow-pro \
  --env JWT_SECRET="your-secret" \
  --env NODE_ENV="production"

# Enable startup on boot
pm2 startup
pm2 save

# Monitor
pm2 monit
pm2 logs eduflow-pro
```

### PM2 Ecosystem File

Create `ecosystem.config.js`:

```javascript
module.exports = {
  apps: [{
    name: 'eduflow-pro',
    script: 'backend/server.ts',
    interpreter: 'tsx',
    env: {
      NODE_ENV: 'production',
      PORT: 5000,
      JWT_SECRET: 'your-strong-secret-here',
      SESSION_SECRET: 'your-strong-session-secret',
      DB_CLIENT: 'pg',
      PG_CONNECTION_STRING: 'postgres://user:pass@db-host:5432/eduflow',
      REDIS_URL: 'redis://cache-host:6379',
      STORAGE_DRIVER: 's3',
      AWS_S3_BUCKET: 'eduflow-prod',
      AWS_ACCESS_KEY_ID: '...',
      AWS_SECRET_ACCESS_KEY: '...',
      SMTP_HOST: 'smtp.example.com',
      SMTP_PORT: 587,
      SMTP_USER: 'smtp-user',
      SMTP_PASS: 'smtp-password',
      STRIPE_SECRET_KEY: 'sk_live_...',
      STRIPE_PUBLISHABLE_KEY: 'pk_live_...',
      STRIPE_WEBHOOK_SECRET: 'whsec_...',
      SENTRY_DSN: 'https://example.ingest.sentry.io/123',
    },
    instances: 'max',
    max_memory_restart: '500M',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
  }]
};
```

> **Important:** Single-instance SQLite and local disk are development conveniences only. Production should use PostgreSQL, Redis, and object storage so the app can scale horizontally.

---

## Database

### Production

Production deployments should set `DB_CLIENT=pg` and point `PG_CONNECTION_STRING` at PostgreSQL.

### Local Development

The fallback database file `school.db` is created in the project root directory on first run when using SQLite locally.

### Backups

```bash
# PostgreSQL example
pg_dump "$PG_CONNECTION_STRING" > eduflow.$(date +%Y%m%d).sql

# Optional local SQLite backup
cp school.db school.db.backup.$(date +%Y%m%d)

# Or use the built-in backup API
curl -X POST http://localhost:5000/api/data/backup \
  -H "Authorization: Bearer <token>"
```

### Schema Management

- PostgreSQL production mode should run the versioned Knex migrations
- SQLite local mode can still auto-create schema via `db.ts`
- All tables include `school_id` for multi-tenant isolation
- Primary keys are UUID strings
- WAL (Write-Ahead Logging) mode is enabled for local SQLite performance

### Data Persistence

- PostgreSQL backups and WAL retention
- Redis persistence / managed Redis durability
- S3 object storage bucket data
- Optional local-development files only:
  - `school.db`
  - `school.db-wal`
  - `school.db-shm`
  - `uploads/`

Ensure production backups cover PostgreSQL, Redis strategy, S3 retention, and credential recovery for Stripe/Sentry/SMTP.

---

## File Storage

Production uploads should use `STORAGE_DRIVER=s3` with an S3-compatible bucket.

Local development can still use the `uploads/` directory on disk. If you do:

- Ensure the `uploads/` directory exists and is writable
- Include it in local backup procedures when needed
- Mount it as a persistent volume for containerized local development

---

## Reverse Proxy (Nginx)

Recommended Nginx configuration for production:

```nginx
server {
    listen 80;
    server_name yourdomain.com;

    # Redirect to HTTPS
    return 301 https://$server_name$request_uri;
}

server {
    listen 443 ssl http2;
    server_name yourdomain.com;

    ssl_certificate     /etc/ssl/certs/yourdomain.com.crt;
    ssl_certificate_key /etc/ssl/private/yourdomain.com.key;

    # Security headers
    add_header X-Frame-Options DENY;
    add_header X-Content-Type-Options nosniff;
    add_header X-XSS-Protection "1; mode=block";
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains";

    # Proxy to Express
    location / {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }

    # SSE support for AI streaming
    location /api/concierge/chat/stream {
        proxy_pass http://127.0.0.1:5000;
        proxy_http_version 1.1;
        proxy_set_header Connection '';
        proxy_buffering off;
        proxy_cache off;
        chunked_transfer_encoding off;
    }

    # File upload size
    client_max_body_size 50M;
}
```

---

## Docker

### Dockerfile

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Install pnpm
RUN npm install -g pnpm

# Install dependencies
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

# Copy source
COPY . .

# Build frontend
RUN pnpm run build

# Expose port
EXPOSE 5000

# Environment
ENV NODE_ENV=production

# Start
CMD ["npx", "tsx", "backend/server.ts"]
```

### docker-compose.yml

```yaml
version: '3.8'

services:
  eduflow:
    build: .
    ports:
      - "5000:5000"
    environment:
      - JWT_SECRET=${JWT_SECRET}
      - GEMINI_API_KEY=${GEMINI_API_KEY}
      - NODE_ENV=production
    volumes:
      - db-data:/app/school.db
      - uploads:/app/uploads
    restart: unless-stopped

volumes:
  db-data:
  uploads:
```

---

## Security Checklist

- Footer app providers are configured through shared env vars:
  - `FOOTER_MEDIA_*`
  - `FOOTER_STUDIO_*`
  - `FOOTER_MARKET_*`
  - `FOOTER_FOOD_*`
  - `FOOTER_BOOKING_*`
  - `FOOTER_WALLET_*`
  - `FOOTER_RELIGION_*`
  - `FOOTER_SPORT_*`
- Each app accepts:
  - `ENABLED`
  - `PROVIDER_URL`
  - `PROVIDER_TOKEN`
  - `PROVIDER_TIMEOUT_MS`
- When `FOOTER_<APP>_ENABLED=true`, set a real `FOOTER_<APP>_PROVIDER_URL` or production startup validation will fail.
- Legacy individual-only env aliases remain readable for backward compatibility, but new deployments should use the shared `FOOTER_<APP>_*` names.

- [ ] Set a strong, unique `JWT_SECRET` (min 64 characters)
- [ ] Set a strong, unique `SESSION_SECRET`
- [ ] Run behind HTTPS (TLS termination at reverse proxy)
- [ ] Set `NODE_ENV=production`
- [ ] Configure PostgreSQL backups, Redis durability, and S3 retention
- [ ] Configure SMTP, Stripe, and Sentry secrets
- [ ] Configure firewall — only expose ports 80/443
- [ ] Enable rate limiting (already built into the app)
- [ ] Review CORS settings for your domain
- [ ] Set up regular database backups
- [ ] Monitor application logs via Winston logger
- [ ] Keep Node.js and dependencies updated

---

## Monitoring

### Health Check

```bash
curl http://localhost:5000/api/health/ready
# → { "status": "ready" | "degraded", "data": { ... } }
```

### Logs

The application uses Winston for structured logging:
- Console output in development
- File-based logging available via Winston transports
- Morgan HTTP request logging is enabled

### System Metrics

The `/api/system`, `/api/metrics`, and `/api/analytics` endpoints provide:
- Active user counts
- Database size
- Memory usage
- Request counts
- Error rates

---

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Port already in use | Change `PORT` env variable or kill the existing process |
| Database connectivity errors | Verify `PG_CONNECTION_STRING` and PostgreSQL network access |
| Redis degraded warnings | Verify `REDIS_URL` and Redis reachability |
| JWT errors after deploy | Verify `JWT_SECRET` is set consistently across restarts |
| AI Concierge not working | Verify `GEMINI_API_KEY` is set and valid |
| Upload failures | Verify S3 credentials in production or local `uploads/` permissions in development |
| Build failures | Run `pnpm install` first; check Node.js version ≥ 18 |
| CORS errors | Configure allowed origins in server.ts for your frontend domain |
| Slow queries | Review PostgreSQL indexes and query plans; local SQLite guidance only applies in development |
