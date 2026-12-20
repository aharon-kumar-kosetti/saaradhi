FROM node:22-alpine AS builder
WORKDIR /app/api

COPY api/package.json api/package-lock.json ./
RUN npm ci

COPY api/tsconfig.json api/tsconfig.build.json api/nest-cli.json ./
COPY api/src ./src
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app/api
ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0

COPY api/package.json api/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --from=builder /app/api/dist ./dist
COPY api/scripts ./scripts
COPY data /app/data
COPY kb /app/kb

RUN mkdir -p /app/api/.data

EXPOSE 3000

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/main.js"]
