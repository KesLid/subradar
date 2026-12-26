FROM node:22-alpine AS builder
WORKDIR /app

COPY server/package*.json ./server/
COPY client/package*.json ./client/
RUN npm --prefix server ci && npm --prefix client ci

COPY server ./server
COPY client ./client
RUN npm --prefix server run build && npm --prefix client run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=4000

# Run as non-root user for container hardening
RUN addgroup -S subradar && adduser -S subradar -G subradar

COPY --from=builder /app/server/package*.json ./server/
RUN npm --prefix server ci --omit=dev

COPY --from=builder /app/server/dist ./server/dist
COPY --from=builder /app/client/dist ./client/dist

RUN mkdir -p /app/server/data && chown -R subradar:subradar /app
USER subradar

WORKDIR /app/server
EXPOSE 4000
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/health || exit 1

CMD ["node", "dist/index.js"]
