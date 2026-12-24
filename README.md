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

Switch to 3D to enable actual MapLibre terrain and hillshade, then adjust pitch. The USGS basemap supplies cartographic contours where its tiles include them. Mapzen Terrarium is the default elevation source. Change `VITE_TERRAIN_TILES`, `VITE_TERRAIN_ENCODING` (`terrarium` or `mapbox`), and `VITE_TERRAIN_ATTRIBUTION` together for another DEM provider, or set the tile template to `off` to disable terrain. Tile failure falls back to 2D. [MapLibre terrain](https://maplibre.org/maplibre-gl-js/docs/examples/3d-terrain/) · [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)
