FROM node:24-bookworm-slim AS development
WORKDIR /app
RUN npm install --global pnpm@11.25.0
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
EXPOSE 5173
CMD ["pnpm", "dev", "--host", "0.0.0.0"]

FROM development AS build
ARG VITE_API_BASE=/api
ARG VITE_BASEMAP_TILES
ARG VITE_BASEMAP_ATTRIBUTION
ARG VITE_BASEMAP_TILE_SIZE
ARG VITE_TERRAIN_TILES
ARG VITE_TERRAIN_ENCODING
ARG VITE_TERRAIN_ATTRIBUTION
RUN pnpm build

FROM nginx/nginx-unprivileged:stable-alpine AS production
ENV TRAIL_PROXY_UPSTREAM=http://api:8000 \
    NGINX_ENVSUBST_FILTER=^TRAIL_PROXY_UPSTREAM$
COPY --from=build /app/dist /usr/share/nginx/html
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
EXPOSE 8080
