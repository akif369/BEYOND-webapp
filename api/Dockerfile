FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY api ./api
COPY lib/member-api-contract.ts ./lib/
RUN npm run api:build

FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=5001
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/api-dist ./api-dist
COPY api/migrations ./api/migrations
USER node
EXPOSE 5001
CMD ["node", "api-dist/api/server.js"]
