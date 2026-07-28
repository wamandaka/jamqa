FROM node:20-alpine AS builder
WORKDIR /app
COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/shared ./packages/shared
COPY apps/backend ./apps/backend
RUN npm install -g pnpm
RUN pnpm install --frozen-lockfile
RUN pnpm --filter @jamdev/shared build
RUN pnpm --filter @jamdev/backend prisma:generate
RUN pnpm --filter @jamdev/backend build

FROM node:20-alpine AS runner
WORKDIR /app
COPY --from=builder /app /app
EXPOSE 3000
CMD ["node", "apps/backend/dist/main"]
