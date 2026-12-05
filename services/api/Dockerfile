# Build context MUST be the repository root:
#   docker build -f services/api/Dockerfile -t saathi-api .
FROM node:20-alpine AS builder
WORKDIR /app

# 1. Build the shared package from source
COPY packages/shared/package.json ./packages/shared/package.json
COPY packages/shared/tsconfig.json ./packages/shared/tsconfig.json
COPY packages/shared/src ./packages/shared/src
WORKDIR /app/packages/shared
RUN npm install --ignore-scripts && npx tsc

# 2. Install + build the API (file:../packages/shared resolves correctly on Linux)
WORKDIR /app/services/api
COPY services/api/package.json ./package.json
RUN npm install --ignore-scripts
RUN npx prisma generate
COPY services/api/tsconfig.json ./tsconfig.json
COPY services/api/src ./src
RUN npm run build

FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV PORT=10000

COPY --from=builder /app/services/api/package.json ./package.json
COPY --from=builder /app/services/api/node_modules ./node_modules
COPY --from=builder /app/services/api/dist ./dist
COPY --from=builder /app/services/api/prisma ./prisma
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist

EXPOSE 10000
# For production PostgreSQL: set DATABASE_URL to your managed DB and change
# the Prisma datasource provider to "postgresql" before building (see DEPLOYMENT.md).
CMD ["sh", "-c", "npx prisma migrate deploy && node dist/src/index.js"]
