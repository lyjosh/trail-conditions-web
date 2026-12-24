# Trailmark

Washington hiking and trip planning. The frontend uses React, TypeScript and Vite. The sibling `trail-conditions-api` repository provides the catalog and account API.

## Local development

Use Node 24 and pnpm 11.25. Start the API on port 8000, then run the following from this repository.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the Vite app](http://127.0.0.1:5173). Copy `.env.example` to `.env` to override the default API target. Vite proxies requests under `/api` to the backend.

To start both repositories in Docker Compose, clone the two checkouts alongside each other, configure the backend's `.env`, and run `docker compose up --build` here. The web Compose file includes the existing API services and keeps their project name and database volume. Use `pnpm lint`, `pnpm test` and `pnpm build` to verify local changes.

## Basemap

The default map uses USGS Topo raster tiles with MapLibre pan, zoom, rotation and attribution. Set `VITE_BASEMAP_TILES`, `VITE_BASEMAP_ATTRIBUTION`, and optionally `VITE_BASEMAP_TILE_SIZE` for another provider. The tile template must support browser requests from the web origin. [USGS Topo service](https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer)
