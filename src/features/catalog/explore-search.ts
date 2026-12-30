import type { TrailSearch, ViewportQuery } from '../../api/catalog'
import type { TrailFilters } from './filters'

export type ResultMode = 'trails' | 'peaks'
export type SearchArea = Pick<ViewportQuery, 'west' | 'south' | 'east' | 'north'>
export type MapFilters = TrailFilters & { q: string; mode: ResultMode }
export const pageSize = 12
export const areaKeys = ['west', 'south', 'east', 'north'] as const
export const filterKeys = ['region', 'min_distance_km', 'max_distance_km', 'min_elevation_gain_m',
  'max_elevation_gain_m', 'difficulty', 'route_type'] as const

export function readArea(params: URLSearchParams): SearchArea | undefined {
  if (!areaKeys.every((key) => params.get(key)?.trim())) return
  const [west, south, east, north] = areaKeys.map((key) => Number(params.get(key)))
  if (west >= -180 && west < east && east <= 180 && south >= -90 && south < north && north <= 90) {
    return { west, south, east, north }
  }
}

export function readFilters(params: URLSearchParams): TrailFilters {
  const number = (key: string, minimum: number, integer = false) => {
    const raw = params.get(key)?.trim()
    const value = raw ? Number(raw) : NaN
    return Number.isFinite(value) && value >= minimum && (!integer || Number.isSafeInteger(value)) ? value : undefined
  }
  const minDistance = number('min_distance_km', 0)
  const maxDistance = number('max_distance_km', Number.MIN_VALUE)
  const minGain = number('min_elevation_gain_m', 0, true)
  const maxGain = number('max_elevation_gain_m', 0, true)
  const difficulty = params.get('difficulty')
  const route = params.get('route_type')
  return {
    region: params.get('region')?.trim().slice(0, 120) || undefined,
    min_distance_km: minDistance,
    max_distance_km: maxDistance !== undefined && maxDistance >= (minDistance ?? 0) ? maxDistance : undefined,
    min_elevation_gain_m: minGain,
    max_elevation_gain_m: maxGain !== undefined && maxGain >= (minGain ?? 0) ? maxGain : undefined,
    difficulty: difficulty === 'easy' || difficulty === 'moderate' || difficulty === 'hard' ? difficulty : undefined,
    route_type: route === 'loop' || route === 'out_and_back' || route === 'point_to_point' ? route : undefined,
  }
}

export function readSort(params: URLSearchParams): NonNullable<TrailSearch['sort_by']> {
  const sort = params.get('sort')
  return sort === 'distance' || sort === 'elevation_gain' ? sort : 'name'
}

export function nearbyArea(longitude: number, latitude: number): SearchArea {
  const lon = Math.round(longitude * 10) / 10
  const lat = Math.round(latitude * 10) / 10
  const width = Math.round(0.25 / Math.max(0.1, Math.cos(lat * Math.PI / 180)) * 1000) / 1000
  return { west: Math.max(-180, lon - width), east: Math.min(180, lon + width),
    south: Math.max(-90, lat - 0.25), north: Math.min(90, lat + 0.25) }
}
