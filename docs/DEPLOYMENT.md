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
| pnpm | 9+ |
| OS | Linux, macOS, or Windows |

No external database server required — SQLite runs embedded.

---

## Environment Variables

| Variable | Required | Default | Description |
|----------|----------|---------|-------------|
| `PORT` | No | `5000` | Server listening port |
| `JWT_SECRET` | **Yes (prod)** | Hardcoded dev value | Secret for signing JWTs — **must override in production** |
| `GEMINI_API_KEY` | No | — | Google Gemini API key for AI Concierge |
| `NODE_ENV` | No | `development` | Set to `production` for prod builds |

> **Warning:** The JWT secret defaults to a hardcoded value in development. Never deploy without setting a strong, unique `JWT_SECRET` environment variable.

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
- Auto-creates `school.db` with full schema on first run
- Seeds a default admin account:
  - Email: `admin@school.edu`
  - Password: `admin123`
  - School ID: `school_1`

Visit `http://localhost:5000` to access the app.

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
export GEMINI_API_KEY="your-gemini-key"  # Optional, for AI features
export NODE_ENV="production"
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
    },
    instances: 1,         // SQLite: single instance only
    max_memory_restart: '500M',
    log_date_format: 'YYYY-MM-DD HH:mm:ss',
  }]
};
```

> **Important:** SQLite does not support multiple writer processes. Always run a single instance. Use WAL mode (already enabled) for concurrent read performance.

---

## Database

### Location

The database file `school.db` is created in the project root directory on first run.

### Backups

```bash
# Simple file copy (safe with WAL mode)
cp school.db school.db.backup.$(date +%Y%m%d)

# Or use the built-in backup API
curl -X POST http://localhost:5000/api/data/backup \
  -H "Authorization: Bearer <token>"
```

### Schema Management

- Schema is auto-created on server start via `db.ts`
- All tables include `school_id` for multi-tenant isolation
- Primary keys are UUID strings
- WAL (Write-Ahead Logging) mode is enabled for performance

### Data Persistence

- `school.db` — Main database file
- `school.db-wal` — WAL file (auto-managed)
- `school.db-shm` — Shared memory file (auto-managed)
- `uploads/` — Uploaded files directory

Ensure all these files/directories are included in backups and persisted across deployments.

---

## File Storage

Uploaded files are stored in the `uploads/` directory on the local filesystem. Ensure:

- The `uploads/` directory exists and is writable
- It is included in backup procedures
- For containerized deployments, mount it as a persistent volume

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

- [ ] Set a strong, unique `JWT_SECRET` (min 64 characters)
- [ ] Run behind HTTPS (TLS termination at reverse proxy)
- [ ] Set `NODE_ENV=production`
- [ ] Restrict database file permissions (`chmod 600 school.db`)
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
curl http://localhost:5000/api/health
# → { "status": "ok" }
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
| Database locked errors | Ensure only one server instance is running (SQLite limitation) |
| JWT errors after deploy | Verify `JWT_SECRET` is set consistently across restarts |
| AI Concierge not working | Verify `GEMINI_API_KEY` is set and valid |
| Upload failures | Ensure `uploads/` directory exists with write permissions |
| Build failures | Run `pnpm install` first; check Node.js version ≥ 18 |
| CORS errors | Configure allowed origins in server.ts for your frontend domain |
| Slow queries | SQLite indexes are auto-created; check db.ts for index definitions |
