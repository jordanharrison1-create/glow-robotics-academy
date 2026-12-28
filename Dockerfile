# One container serves the site, the accounts and the league.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=8787 STATIC_DIR=/app/dist DATABASE_PATH=/data/glow.db
# The server uses only what comes with Node, so there is nothing to install here.
COPY package.json ./
COPY server ./server
COPY engine ./engine
COPY content ./content
COPY --from=build /app/dist ./dist
VOLUME /data
EXPOSE 8787
CMD ["node", "--disable-warning=ExperimentalWarning", "server/index.ts"]
