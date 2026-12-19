FROM node:24-alpine AS web
WORKDIR /web
COPY web/package*.json ./
RUN npm ci
COPY web/ ./
RUN npm run build

FROM node:24-alpine
WORKDIR /app/server
ENV NODE_ENV=production WEB_DIR=/app/web/dist DATABASE_PATH=/data/bkgen.db
COPY server/package*.json ./
RUN npm ci --omit=dev
COPY server/src ./src
COPY --from=web /web/dist /app/web/dist
VOLUME /data
EXPOSE 3000
CMD ["node", "src/main.ts"]
