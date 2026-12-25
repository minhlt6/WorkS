# syntax=docker/dockerfile:1

FROM node:22-alpine AS base
WORKDIR /app
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@11.23.0 --activate

FROM base AS builder
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/maritime-constants/package.json ./packages/maritime-constants/
COPY packages/shared-types/package.json ./packages/shared-types/
COPY apps/api/package.json ./apps/api/
COPY apps/web-admin/package.json ./apps/web-admin/
COPY apps/mobile/package.json ./apps/mobile/

RUN pnpm install --frozen-lockfile

COPY packages ./packages
COPY apps/api ./apps/api

RUN pnpm --filter @crewlink/maritime-constants build \
  && pnpm --filter @crewlink/shared-types build \
  && pnpm --filter @crewlink/api build \
  && pnpm --filter @crewlink/api --prod deploy --legacy /app/pruned

FROM builder AS migrator
WORKDIR /app/apps/api
CMD ["pnpm", "db:migrate"]

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV API_PORT=4000

RUN addgroup -S nodejs && adduser -S nestjs -G nodejs

COPY --from=builder --chown=nestjs:nodejs /app/pruned ./
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/dist ./dist
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/drizzle ./drizzle
COPY --from=builder --chown=nestjs:nodejs /app/apps/api/drizzle.config.ts ./drizzle.config.ts

USER nestjs
EXPOSE 4000

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:4000/api/v1/system/health || exit 1

CMD ["sh", "-c", "if [ \"${RUN_MIGRATIONS:-false}\" = \"true\" ]; then node -e \"const postgres=require('postgres');const {drizzle}=require('drizzle-orm/postgres-js');const {migrate}=require('drizzle-orm/postgres-js/migrator');(async()=>{const sql=postgres(process.env.DATABASE_URL,{max:1});await migrate(drizzle(sql),{migrationsFolder:'./drizzle'});await sql.end();})().catch(e=>{console.error(e);process.exit(1);});\"; fi && exec node dist/src/main.js"]
