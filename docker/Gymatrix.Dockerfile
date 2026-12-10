FROM node:24-bookworm-slim
WORKDIR /app
ENV PUPPETEER_SKIP_DOWNLOAD=true
COPY --from=gymatrix package.json package-lock.json ./
RUN npm ci
COPY --from=gymatrix tsconfig.json tsconfig.build.json ./
COPY --from=gymatrix scripts/copy-migrations.cjs ./scripts/
COPY --from=gymatrix src ./src
RUN npm run build
COPY gymatrix-server.cjs ./
USER node
CMD ["node", "gymatrix-server.cjs"]
