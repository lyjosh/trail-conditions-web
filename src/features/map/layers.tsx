import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import type { FeatureCollection, Point, LineString } from 'geojson'
import { LocateFixed, MapPin, Mountain, X } from 'lucide-react'
import { LngLatBounds, type GeoJSONSource, type Map as LibreMap, type MapLayerMouseEvent } from 'maplibre-gl'
import { Link, useLocation } from 'react-router'
import { catalog, type MapFeature, type ViewportQuery } from '../../api/catalog'
import { errorMessage } from '../../api/client'
import { Button, Status, buttonClass } from '../../components/ui'
import type { Selection } from '../catalog/selection'
import type { MapFilters, SearchArea } from '../catalog/explore-search'
import { washingtonBounds } from './config'
import type { CatalogMapProps } from './map-view'
import { TrailPreview, type HoveredTrail } from './trail-preview'

const markers = 'viewport-markers'
const footprints = 'selected-route'
const selectedPoint = 'selected-point'
const clusters = 'marker-clusters'
const points = 'marker-points'

type MarkerData = { kind: Selection['kind']; slug: string; name: string; hasRoute?: boolean; source?: string; sourceUrl?: string }

function empty<T extends Point | LineString>(): FeatureCollection<T> {
  return { type: 'FeatureCollection', features: [] }
}

function markersData(features: MapFeature[]): FeatureCollection<Point, MarkerData> {
  return {
    type: 'FeatureCollection',
    features: features.map(({ id, geometry, properties }) => ({
      type: 'Feature', id,
      geometry: { type: 'Point', coordinates: geometry.coordinates },
      properties: {
        kind: properties.kind, slug: properties.slug, name: properties.name,
        ...(properties.kind === 'trailhead' ? { hasRoute: properties.has_route } : {
          source: properties.provenance.source, sourceUrl: properties.provenance.source_url,
        }),
      },
    })),
  }
}

function buildLayers(map: LibreMap) {
  if (map.getSource(markers)) return
  map.addSource(markers, { type: 'geojson', data: empty<Point>(), cluster: true, clusterRadius: 34, clusterMaxZoom: 11 })
  map.addSource(footprints, { type: 'geojson', data: empty<LineString>() })
  map.addSource(selectedPoint, { type: 'geojson', data: empty<Point>() })
  map.addLayer({
    id: 'route-casing', type: 'line', source: footprints, layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#fff9e9', 'line-width': 8, 'line-opacity': 0.92 },
  })
  map.addLayer({
    id: 'route-trace', type: 'line', source: footprints, layout: { 'line-cap': 'round', 'line-join': 'round' },
    paint: { 'line-color': '#aa4b21', 'line-width': 4.6 },
  })
  map.addLayer({
    id: clusters, type: 'circle', source: markers, filter: ['has', 'point_count'],
    paint: { 'circle-color': '#325645', 'circle-opacity': 0.84,
      'circle-radius': ['step', ['get', 'point_count'], 13, 5, 17, 20, 21],
      'circle-stroke-color': '#f5f0dd', 'circle-stroke-width': 3 },
  })
  map.addLayer({
    id: 'cluster-marker-count', type: 'symbol', source: markers, filter: ['has', 'point_count'],
    layout: {
      'text-field': ['to-string', ['get', 'point_count']],
      'text-font': ['Noto Sans Regular'],
      'text-size': 13,
      'text-allow-overlap': true,
      'text-ignore-placement': true,
    },
    paint: { 'text-color': '#ffffff', 'text-halo-color': '#325645', 'text-halo-width': 1 },
  })
  map.addLayer({
    id: points, type: 'circle', source: markers, filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-radius': 7, 'circle-stroke-color': '#fffff3', 'circle-stroke-width': 1.8,
      'circle-color': ['match', ['get', 'kind'], 'trailhead', '#245641', '#a85229'],
    },
  })
  map.addLayer({
    id: 'active-spot', type: 'circle', source: selectedPoint,
    paint: { 'circle-radius': 10, 'circle-color': '#173d2d', 'circle-stroke-color': '#ffedb9', 'circle-stroke-width': 3 },
  })
}

function viewportQuery(map: LibreMap): ViewportQuery | null {
  const box = map.getBounds()
  const down = (value: number) => Math.floor(value * 1000) / 1000
  const up = (value: number) => Math.ceil(value * 1000) / 1000
  const query = { west: Math.max(-180, down(box.getWest())), east: Math.min(180, up(box.getEast())),
    south: Math.max(-90, down(box.getSouth())), north: Math.min(90, up(box.getNorth())), limit: 200 }
  return query.west < query.east && query.south < query.north ? query : null
}

function motionTime() {
  return matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 470
}

function useViewport(map: LibreMap, enabled: boolean) {
  const [box, setBox] = useState<ViewportQuery | null>(null)
  useEffect(() => {
    if (!enabled) return
    let timer: number
    const update = () => {
      clearTimeout(timer)
      timer = window.setTimeout(() => {
        const next = viewportQuery(map)
        setBox((current) => current && next && current.west === next.west && current.east === next.east &&
          current.south === next.south && current.north === next.north ? current : next)
      }, 170)
    }
    update()
    const listener = map.on('moveend', update)
    return () => { clearTimeout(timer); listener.unsubscribe() }
  }, [map, enabled])
  return enabled ? box : null
}

function filteredViewport(box: ViewportQuery | null, area?: SearchArea, filters?: MapFilters): ViewportQuery | null {
  if (!box) return null
  const bounds = area ? {
    west: Math.max(box.west, area.west), east: Math.min(box.east, area.east),
    south: Math.max(box.south, area.south), north: Math.min(box.north, area.north),
  } : box
  if (bounds.west >= bounds.east || bounds.south >= bounds.north) return null
  return { ...box, ...bounds, ...(filters?.mode === 'peaks' ? { mode: filters.mode, q: filters.q } : filters) }
}

export function MapLayers({ map, selection, onSelect, viewport = true, filters, area, onSearchArea }:
  CatalogMapProps & { map: LibreMap }) {
  const [hovered, setHovered] = useState<HoveredTrail | null>(null)
  const previewTimer = useRef<number | undefined>(undefined)
  const location = useLocation()
  const box = useViewport(map, viewport)
  const extent = useQuery(catalog.viewport(filteredViewport(box, area, filters)))
  const slug = selection?.kind === 'trailhead' && selection.hasRoute !== false ? selection.slug : ''
  const route = useQuery(catalog.route(slug))
  const { west, south, east, north } = area ?? {}

  useEffect(() => {
    if (west === undefined || south === undefined || east === undefined || north === undefined) return
    map.fitBounds([[west, south], [east, north]], { padding: 24, maxZoom: 14.5, duration: motionTime() })
  }, [map, west, south, east, north])

  useEffect(() => {
    buildLayers(map)
    if (!onSelect) return

    function choose(event: MapLayerMouseEvent) {
      const item = event.features?.[0]
      if (!item || item.geometry.type !== 'Point' || !item.properties) return
      const data = item.properties as MarkerData
      const [lon, lat] = item.geometry.coordinates
      onSelect?.({ kind: data.kind, slug: data.slug, name: data.name, coordinates: [lon, lat],
        hasRoute: data.hasRoute, source: data.source, sourceUrl: data.sourceUrl })
    }
    function expand(event: MapLayerMouseEvent) {
      const item = event.features?.[0]
      if (!item || item.geometry.type !== 'Point') return
      const source = map.getSource<GeoJSONSource>(markers)
      const [lon, lat] = item.geometry.coordinates
      const id = item.properties?.cluster_id
      if (typeof id !== 'number' || !source) return
      void source.getClusterExpansionZoom(id).then((zoom) => {
        if (map.getSource(markers) === source) map.easeTo({ center: [lon, lat], zoom, duration: motionTime() })
      }).catch(() => undefined)
    }
    const entries = [
      map.on('click', points, choose),
      map.on('click', clusters, expand),
      map.on('mouseenter', [points, clusters], () => { map.getCanvas().style.cursor = 'pointer' }),
      map.on('mouseleave', [points, clusters], () => { map.getCanvas().style.cursor = '' }),
    ]
    return () => entries.forEach((entry) => entry.unsubscribe())
  }, [map, onSelect])

  useEffect(() => {
    let dismissed: string | undefined
    let previewSlug: string | undefined
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape') return
      dismissed = previewSlug
      setHovered(null)
    }
    function preview(event: MapLayerMouseEvent) {
      const feature = event.features?.[0]
      if (feature?.geometry.type !== 'Point' || feature.properties?.kind !== 'trailhead') {
        setHovered(null)
        return
      }
      const { slug, name } = feature.properties as MarkerData
      if (dismissed === slug) return
      previewSlug = slug
      window.clearTimeout(previewTimer.current)
      const [longitude, latitude] = feature.geometry.coordinates
      setHovered((current) => current?.slug === slug ? current : {
        slug, name, coordinates: [longitude, latitude],
      })
    }
    const subscriptions = [
      map.on('mousemove', points, preview),
      map.on('mouseleave', points, () => {
        dismissed = undefined
        window.clearTimeout(previewTimer.current)
        previewTimer.current = window.setTimeout(() => setHovered(null), 250)
      }),
      map.on('movestart', () => setHovered(null)),
      map.on('click', () => setHovered(null)),
    ]
    window.addEventListener('keydown', dismiss)
    return () => {
      subscriptions.forEach((subscription) => subscription.unsubscribe())
      window.removeEventListener('keydown', dismiss)
      window.clearTimeout(previewTimer.current)
    }
  }, [map])
  useEffect(() => {
    map.getSource<GeoJSONSource>(markers)?.setData(markersData(extent.data?.features ?? []))
  }, [map, extent.data])

  useEffect(() => {
    const point = empty<Point>()
    if (selection) point.features.push({
      type: 'Feature', geometry: { type: 'Point', coordinates: selection.coordinates }, properties: {},
    })
    map.getSource<GeoJSONSource>(selectedPoint)?.setData(point)
    const line = empty<LineString>()
    if (route.data) line.features.push({
      type: 'Feature', geometry: { type: 'LineString', coordinates: route.data.geometry.coordinates }, properties: {},
    })
    map.getSource<GeoJSONSource>(footprints)?.setData(line)
    if (!selection || (slug && route.isPending)) return
    if (route.data) {
      const bounds = new LngLatBounds()
      for (const position of route.data.geometry.coordinates) bounds.extend(position)
      map.fitBounds(bounds, { padding: 55, maxZoom: 14.5, duration: motionTime(), pitch: map.getPitch() })
    } else {
      map.easeTo({ center: selection.coordinates, zoom: Math.max(map.getZoom(), 11.8), duration: motionTime() })
    }
  }, [map, selection, slug, route.data, route.isPending])

  const credits = (extent.data?.features ?? []).flatMap(({ properties }) => 'provenance' in properties ? [properties.provenance] : [])
  if (route.data) credits.push(route.data.properties.provenance)
  const sources = new Map(credits.map(({ source, source_url }) => source === 'OpenStreetMap'
    ? ['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright']
    : [source, source_url]))

  return (
    <>
      {hovered && <TrailPreview key={hovered.slug} map={map} trail={hovered}
        onEnter={() => window.clearTimeout(previewTimer.current)} onLeave={() => setHovered(null)} />}
      {viewport && <Button className="map-overview" tone="secondary" aria-label="Zoom to Washington" onClick={() => {
        onSelect?.(null)
        map.fitBounds(washingtonBounds, { padding: 28, duration: motionTime(), pitch: map.getPitch() })
      }}><LocateFixed size={17} aria-hidden /></Button>}
      <div className="map-results-info">
        {onSearchArea && <Button className="map-search-area" tone="secondary" onClick={() => {
          const bounds = viewportQuery(map)
          if (bounds) onSearchArea({ west: bounds.west, south: bounds.south, east: bounds.east, north: bounds.north })
        }}>Search this area</Button>}
        {extent.error && viewport && <Status kind="error">{errorMessage(extent.error)}</Status>}
        {extent.data?.truncated && viewport && <Status>Zoom in to see more markers.</Status>}
        {selection && viewport && <div className="map-selection">
          <div>
            <strong>{selection.name}</strong>
            <p>{selection.kind === 'trailhead'
              ? route.data ? 'Mapped hiking route' : route.error ? 'Route could not load' : slug && route.isPending ? 'Loading route…' : 'Trailhead · route unavailable'
              : selection.kind === 'peak' ? 'Summit' : 'Viewpoint'}</p>
            {selection.source && selection.sourceUrl && <a href={selection.sourceUrl} className="source-link">{selection.source}</a>}
          </div>
          {selection.kind === 'trailhead' && <Link to={`/trails/${selection.slug}`} state={{ exploreSearch: location.search }} className={buttonClass('primary')}>View trail</Link>}
          {onSelect && <Button tone="plain" aria-label="Clear selected map feature" onClick={() => onSelect(null)}><X size={17} aria-hidden /></Button>}
        </div>}
        {viewport && <div className="map-legend" aria-label="Map legend">
          {filters?.mode !== 'peaks' && <span><MapPin size={14} aria-hidden /> Trailheads</span>}
          {filters?.mode !== 'trails' && <span><Mountain size={15} aria-hidden /> Peaks</span>}
        </div>}
        {sources.size > 0 && <div className="map-source-links">
          {[...sources].map(([name, url]) => <a key={name} href={url}>{name}</a>)}
        </div>}
      </div>
    </>
  )
}
