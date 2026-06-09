# Build stage
FROM node:20-alpine AS builder
WORKDIR /app

# Install pnpm
RUN corepack enable && corepack prepare pnpm@10.28.2 --activate

# Install ALL dependencies (including tsx for dev+build)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/package.json
COPY mobile/package.json ./mobile/package.json
COPY packages/config/package.json ./packages/config/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/utils/package.json ./packages/utils/package.json
COPY tests/e2e/package.json ./tests/e2e/package.json
RUN pnpm install --frozen-lockfile

# Build frontend
COPY . .
RUN pnpm run build

# Production stage
FROM node:20-alpine
WORKDIR /app

# Install chromium and fonts for Puppeteer
RUN apk add --no-cache \
      chromium \
      nss \
      freetype \
      harfbuzz \
      ca-certificates \
      ttf-freefont

ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true \
    PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

RUN corepack enable && corepack prepare pnpm@10.28.2 --activate

# Install production dependencies (tsx is in dependencies for runtime)
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/web/package.json ./apps/web/package.json
COPY mobile/package.json ./mobile/package.json
COPY packages/config/package.json ./packages/config/package.json
COPY packages/ui/package.json ./packages/ui/package.json
COPY packages/utils/package.json ./packages/utils/package.json
COPY tests/e2e/package.json ./tests/e2e/package.json
RUN pnpm install --frozen-lockfile --prod

# Copy built frontend and backend source
COPY --from=builder /app/apps/web/dist ./apps/web/dist
COPY --from=builder /app/apps/web/public ./apps/web/public
COPY backend ./backend
COPY shared ./shared

# Create uploads and data directories
RUN mkdir -p uploads/documents uploads/avatars uploads/general data

# Non-root user for security
RUN addgroup -g 1001 -S appgroup && \
    adduser -S appuser -u 1001 -G appgroup && \
    chown -R appuser:appgroup /app
USER appuser

ENV NODE_ENV=production
ENV PORT=5000
ENV DB_CLIENT=pg

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --retries=3 \
  CMD wget -qO- http://localhost:5000/api/health || exit 1

CMD ["node_modules/.bin/tsx", "backend/server.ts"]
