# Trailmark

Explore Washington trails and summits in a searchable list or an interactive topographic map. Trailmark shows sourced routes and elevation profiles and lets signed-in users save private trips, dates, notes and packing checklists. The planner brings together daylight estimates, date-scoped forecasts, and current road and weather reports.

The frontend uses React, TypeScript, Vite, MapLibre and Recharts. The sibling `trail-conditions-api` repository provides the FastAPI, PostGIS and Redis services.

Explore reads the connected database. The bundled API seed includes 154 Washington trails, 153 mapped routes and elevation profiles, and eight summit points. Explore URLs preserve the query, filters, sort order, result page, view, and any area you apply. Use **Search this area** after moving the map, or **Near me** to search an approximate area around your browser location.

## Local development

On Windows, start the local database, API, and web app with one command from this repository:

```powershell
powershell -ExecutionPolicy Bypass -File .\start.ps1
```

For VS Code's **Git Bash** terminal, run `bash start.sh` instead. The Bash launcher forwards options to the same Windows startup script; for example, `bash start.sh -SetupOnly`. It requires Git Bash on Windows rather than WSL or Linux.

pnpm is only needed when frontend dependencies need installing. If it is missing, the script uses npm's `npx` to run the pnpm version pinned in `package.json` automatically (requires network access on first use).

The script expects the sibling `trail-conditions-api` checkout with its Python virtual environment installed, Node 24 or newer (with npm), and PostgreSQL with PostGIS. It discovers the existing PostgreSQL binaries at `../trail-conditions-api/.venv/postgresql/pgsql/bin`; use `-PostgresBin 'C:\path\to\pgsql\bin'` for another installation or `-ApiPath` for another API checkout. It creates a separate database on localhost port 55440, generates credentials in the ignored `.local/startup` directory, applies migrations, and seeds missing catalog records on every run. It installs frontend dependencies if needed. Existing Redis settings are honored; Redis is otherwise optional for development.

Open http://127.0.0.1:5173 after startup. Ctrl+C stops the API and database started by the script; database contents persist for the next run. API logs are in `.local/startup/api.log` and `api-error.log`. Keep the generated password file private. Use `-SetupOnly` to initialize and check the database without starting the apps. Ports 8000 and 5173 must be free before starting. The script sets API configuration only for its child processes and restores the calling shell's environment afterward.

Use Node 24 and pnpm 11.25. Apply Alembic head `0005` and seed and start the API on port 8000. From this repository, install and run Vite.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [the Vite app](http://127.0.0.1:5173). Copy `.env.example` to `.env` to override the default API target. Vite proxies requests under `/api` to the backend.

To start both repositories in Docker Compose, clone the two checkouts alongside each other, configure the backend's `.env`, and run `docker compose up --build` here. The web Compose file includes the existing API services and keeps their project name and database volume. Use `pnpm lint`, `pnpm test` and `pnpm build` to verify local changes.

## Production build

Run `pnpm build` to generate `dist/`. Build the unprivileged NGINX image with `docker build --target production .`, or start the complete stack from the sibling checkouts with the production overlay.

```sh
docker compose -f compose.yaml -f compose.production.yaml up --build --wait
```

Set public map and API variables at build time. The default `VITE_API_BASE=/api` uses the proxy at `TRAIL_PROXY_UPSTREAM`, which defaults to `http://api:8000` inside Compose. The production identity configuration requires HTTPS and explicit browser origins. See the AWS and local production instructions in `trail-conditions-api/docs/DEPLOYMENT.md`.

## Basemap

The 2D map uses OpenFreeMap Liberty with trailheads, summits and selected trail routes drawn above it. Liberty needs no API key. The 3D mode uses the USGS Topo basemap by default. The app falls back to the topographic basemap if the Liberty style cannot load. Set `VITE_BASEMAP_TILES`, `VITE_BASEMAP_ATTRIBUTION`, and optionally `VITE_BASEMAP_TILE_SIZE` to override the topographic tiles. The tile template must support browser requests from the web origin. [OpenFreeMap Liberty](https://openfreemap.org/quick_start/) · [USGS Topo service](https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer)

Switch to 3D to enable actual MapLibre terrain and hillshade, then adjust pitch. The USGS basemap supplies cartographic contours where its tiles include them. Mapzen Terrarium is the default elevation source. Change `VITE_TERRAIN_TILES`, `VITE_TERRAIN_ENCODING` (`terrarium` or `mapbox`), and `VITE_TERRAIN_ATTRIBUTION` together for another DEM provider, or set the tile template to `off` to disable terrain. Tile failure falls back to 2D. [MapLibre terrain](https://maplibre.org/maplibre-gl-js/docs/examples/3d-terrain/) · [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/)

## Verification and handoff

Use `pnpm lint`, `pnpm test` and `pnpm build`. For Chromium tests, run `pnpm exec playwright install chromium` and `pnpm test:e2e`. To use installed Chromium instead, set `TRAIL_TEST_BROWSER` to its executable. For the live catalog and account browser tests, set `TRAIL_LIVE_API=1`, point `TRAIL_API_TARGET` to a seeded test API, and add `http://127.0.0.1:4175` to the API's allowed origins. Use a test database for registration and settings tests. Set `TRAIL_TEST_WEB_URL` to the running production frontend URL to exercise the compiled app through its proxy. The browser workflow supports an API ref through its manual input or the `TRAIL_API_CI_REF` repository variable.

The browser suite runs axe checks for WCAG 2.2 A and AA on the pages it exercises. Before release, also verify the deployed map and list, account forms, calendar, elevation table, and trip planner with a keyboard and a screen reader. Automated checks cover only rules and page states they can evaluate.

Regenerate API types with `pnpm exec openapi-typescript http://127.0.0.1:8000/openapi.json -o src/api/schema.generated.ts` while the intended API revision is running. The [project handoff](docs/HANDOFF.md) lists completed workflows, verification and remaining deployment checks.
