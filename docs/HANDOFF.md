# Hiking companion handoff

## Last completed session

Session 3 delivered the frontend and interactive map. The web checkout is on `codex/hiking-companion-session-3`. Read the Session 3 tip with `git log -1 --format="%H %s"` on that branch. The API remains at `ded26f4` on `codex/hiking-companion-session-2`. The previous backend handoff is `trail-conditions-api/docs/HANDOFF.md`. See [SESSION_03.md](sessions/SESSION_03.md) for the web commit history and verification.

## Start the stack

From the web checkout with the API repository beside it and its database password set in the API `.env` file:

```sh
docker compose up --build
```

Open [Trailmark](http://127.0.0.1:5173). The web Compose model includes the existing API services and uses the original project and database volume.

For native development, follow the API README to set `TRAIL_DATABASE_URL`, migrate to `0004`, seed, and start Uvicorn on `127.0.0.1:8000`. In the web checkout:

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Use Node 24 and pnpm 11.25. The web Vite proxy defaults to `/api` and forwards to `TRAIL_API_TARGET`, which defaults to `http://127.0.0.1:8000`. Production can forward `/api` to the API or set `VITE_API_BASE`. Keep public credentials in HTTPS cookies and configure exact backend origins. Use `TRAIL_AUTH_WEB_ORIGIN` and local Mailpit from the API to test delivered account links. Read the [map provider settings](../README.md#basemap) and [API environment contract](../.env.example).

## Frontend conventions

| Area | Current contract |
| --- | --- |
| Routes | `/` Explore, `/trails/:slug` trail detail, `/login`, `/register`, `/reset-password`, `/verify-email`, and protected `/settings` and `/trips`. |
| API client | The TypeScript snapshot `src/api/schema.generated.ts` comes from the backend's OpenAPI. `src/api/client.ts` handles transport, CSRF, credentials, errors and Retry-After. Domain query factories live under `src/api/`. |
| Account state | `accountQuery` caches `GET /auth/me`. A 401 means signed out. `RequireAccount` saves the requested path and query in navigation state. Login verifies the browser cookie. Verification and reset consume URL fragments and clear them before posting. |
| Map | `CatalogMap` is lazy loaded. `selection.ts` defines the selected feature. `map/layers.tsx` applies debounced viewport features, clustered points, selected lines and camera fit. The UI shows an explicit state for missing routes. |
| Elevation | `ElevationSection` and `ProfileChart` render measured distance, gain and high point in the current units. Published statistics are shown separately. Missing profiles render a notice. |
| Planning entry | A trail's Add to Trip destination is `/trips?trail=:slug`. Login carries that destination for a guest. `TripsEntryPage` reads the selected trail to preview the handoff. |

## Session 4 objectives

Implement persistent trips and checklists in the API and protected planner UI in the web checkout. Replace `TripsEntryPage` with the authenticated dashboard and connect its `trail` query parameter to trip creation. Add `/trips/:id`, owner-scoped authorization and the planning migration after `0004`. Reuse the map, elevation, account hooks and styled inputs. Regenerate OpenAPI types when the endpoints change.

Integrate existing weather and planning routes with source timestamps, partial data and confidence. Label estimates and official access reports separately. Keep date-specific planning and same-day reports tied to their actual time windows. Complete the trip workflow and update the handoff with observed verification.

Frontend lint, type checking, 9 unit tests, all 12 Chromium tests, and the Vite build passed. Vite warned about the 1.07 MB lazy map chunk. The API remains at Alembic `0004`. There are four seeded hikes, three routes and profiles, and eight summit points. Live Redis and Compose containers remain unverified on this workstation. The web demo's real basemap and DEM fetches require browser access to their tile hosts. Future deployment should keep visible attribution and review provider availability and scale.
