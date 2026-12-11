FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/core/package.json packages/core/package.json
COPY packages/server/package.json packages/server/package.json
COPY packages/dashboard/package.json packages/dashboard/package.json

RUN npm ci --workspace=@loy-payway/core --workspace=@loy-payway/server --include-workspace-root

COPY packages/core ./packages/core
COPY packages/server ./packages/server

RUN npx --workspace=@loy-payway/server prisma generate --schema=packages/server/prisma/schema.prisma

ENV NODE_ENV=production
EXPOSE 3000

CMD ["npm", "run", "start:server"]
