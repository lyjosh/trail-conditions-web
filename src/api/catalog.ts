import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import type { components, paths } from './schema.generated'
import { isStatus, request, withQuery } from './client'

type Schemas = components['schemas']
export type Trail = Schemas['TrailRead']
export type TrailResult = Schemas['TrailSearchRead']
export type PeakResult = Schemas['PeakRead']
export type MapFeature = Schemas['PointFeature']
export type RouteFeature = Schemas['RouteFeature']
export type ElevationProfile = Schemas['ElevationProfileRead']
export type TrailSearch = NonNullable<paths['/trails/search']['get']['parameters']['query']>
export type PeakSearch = NonNullable<paths['/peaks/search']['get']['parameters']['query']>
export type ViewportQuery = NonNullable<paths['/trails/map']['get']['parameters']['query']>
type Page<T> = { items: T[]; total: number; offset: number; limit: number }

function trailPath(slug: string, suffix = '') {
  return `/trails/${encodeURIComponent(slug)}${suffix}`
}

async function optional<T>(path: string, signal: AbortSignal) {
  try {
    return await request<T>(path, { signal })
  } catch (error) {
    if (isStatus(error, 404)) return null
    throw error
  }
}

export const catalog = {
  trails: (query: TrailSearch) => queryOptions({
    queryKey: ['trails', 'search', query],
    queryFn: ({ signal }) => request<Page<TrailResult>>(withQuery('/trails/search', query), { signal }),
  }),
  peaks: (query: PeakSearch) => queryOptions({
    queryKey: ['peaks', 'search', query],
    queryFn: ({ signal }) => request<Page<PeakResult>>(withQuery('/peaks/search', query), { signal }),
  }),
  viewport: (query: ViewportQuery | null) => queryOptions({
    queryKey: ['trails', 'viewport', query],
    queryFn: ({ signal }) => request<Schemas['ViewportFeatures']>(withQuery('/trails/map', query ?? {}), { signal }),
    enabled: query !== null,
    placeholderData: keepPreviousData,
    staleTime: 120_000,
    refetchOnWindowFocus: false,
  }),
  trail: (slug: string) => queryOptions({
    queryKey: ['trail', slug],
    queryFn: ({ signal }) => request<Trail>(trailPath(slug), { signal }),
    enabled: Boolean(slug),
  }),
  route: (slug: string) => queryOptions({
    queryKey: ['trail', slug, 'route'],
    queryFn: ({ signal }) => optional<RouteFeature>(trailPath(slug, '/route'), signal),
    enabled: Boolean(slug),
  }),
  profile: (slug: string) => queryOptions({
    queryKey: ['trail', slug, 'elevation-profile'],
    queryFn: ({ signal }) => optional<ElevationProfile>(trailPath(slug, '/elevation-profile'), signal),
    enabled: Boolean(slug),
  }),
  weather: (slug: string) => queryOptions({
    queryKey: ['trail', slug, 'weather'],
    queryFn: ({ signal }) => request<Schemas['TrailWeather']>(trailPath(slug, '/weather'), { signal }),
  }),
  conditions: (slug: string) => queryOptions({
    queryKey: ['trail', slug, 'conditions'],
    queryFn: ({ signal }) => request<Schemas['TrailConditions']>(trailPath(slug, '/conditions'), { signal }),
  }),
}
