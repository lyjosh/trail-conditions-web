# Hiking companion handoff

## Last completed session

Session 5 completed the scheduled application work. Both repositories use `codex/hiking-companion-session-5`. The consolidated release report is `trail-conditions-api/docs/sessions/SESSION_05.md` in the adjacent API checkout. The previous web report remains in [SESSION_03.md](sessions/SESSION_03.md).

## Start the stack

From the web checkout with the API repository beside it, set the API database password in the API `.env` file and run Compose.

```sh
docker compose up --build
```

Open [Trailmark](http://127.0.0.1:5173). The web Compose model includes the API services and reuses the original database volume. For native development start PostgreSQL/PostGIS, migrate the API to Alembic head `0005`, seed and run Uvicorn on `127.0.0.1:8000` using the API README. In the web checkout with Node 24 and pnpm 11.25, install dependencies and start Vite.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

The Vite proxy forwards `/api` to `TRAIL_API_TARGET`, which defaults to `http://127.0.0.1:8000`. For production, route `/api` to the API or set `VITE_API_BASE` with the API's exact HTTPS browser origins. See the [map provider settings](../README.md#basemap) and [environment contract](../.env.example).

## Frontend workflows

| Area | Contract |
| --- | --- |
| Browse | `/` for Explore and `/trails/:slug` for trail details. MapLibre and the elevation chart load lazily. Missing geometry leaves the trailhead visible. |
| Account | `/login`, `/register`, `/reset-password`, `/verify-email` and protected `/settings`. `RequireAccount` saves the requested path and query across login. Account links use URL fragments. |
| My Trips | `/trips?trail=:slug` previews a selected trail after login. Save creates a private plan. `/trips` groups plans by status with a calendar view for dated plans. |
| Planner | `/trips/:id` displays the canonical trail, route and profile plus saved date, start time, pace and notes. Complete, reopen and delete actions persist through the API. |
| Checklist | Equipment categories, a configurable essentials template, packed progress, quantities, custom items and opt-in same-day suggestions. |
| Conditions | Date-scoped hourly forecast, daylight estimate, current station weather and snowpack, estimated trail hazards and official vehicle access. Partial data and warning severity are visible. |
| API client | `src/api/schema.generated.ts` mirrors the API's OpenAPI. `src/api/client.ts` handles transport, CSRF, credentials and errors. Private trip queries are keyed by account ID. |

## Release verification

Type checking, lint, 10 Vitest tests and the Vite build passed. All 14 Chromium tests passed through the compiled frontend, native NGINX and the seeded native API. The production Compose configuration passed validation. Docker runtime and live Redis remain unverified on this workstation, and the workflows have no observed hosted run for these branches.

If a deployed browser cannot load the API, check `/api/ready`, the proxy upstream and the API origin allowlist. If client-side pages return 404 on refresh, check the SPA rewrite and the separate asset and API paths. Basemap and DEM layers require browser access to their tile hosts. See the [frontend setup and production build](../README.md) and adjacent API handoff.
