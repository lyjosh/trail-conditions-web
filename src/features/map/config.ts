import type { LngLatBoundsLike, Map, StyleSpecification } from 'maplibre-gl'

export const LIBERTY_STYLE = 'https://tiles.openfreemap.org/styles/liberty'
const topoLayer = 'topographic-map'
const libertyLayerList = 'trailmark:libertyLayers'

export const BASEMAP = 'topographic-basemap'
export const washingtonBounds: LngLatBoundsLike = [[-124.92, 45.46], [-116.76, 49.12]]

function plainAttribution(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

function topographicStyle(): StyleSpecification {
  const url = import.meta.env.VITE_BASEMAP_TILES ||
    'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}'
  const attribution = import.meta.env.VITE_BASEMAP_ATTRIBUTION
    ? plainAttribution(import.meta.env.VITE_BASEMAP_ATTRIBUTION)
    : '<a href="https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer">USGS The National Map</a>'
  return {
    version: 8,
    glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
    sources: {
      [BASEMAP]: {
        type: 'raster',
        tiles: [url],
        tileSize: import.meta.env.VITE_BASEMAP_TILE_SIZE === '512' ? 512 : 256,
        minzoom: 0,
        maxzoom: 16,
        attribution,
      },
    },
    layers: [
      { id: 'map-background', type: 'background', paint: { 'background-color': '#dce6d9' } },
      { id: topoLayer, type: 'raster', source: BASEMAP, paint: {
        'raster-saturation': -0.18,
        'raster-contrast': 0.03,
      } },
    ],
  }
}


export async function loadMapStyle(signal: AbortSignal): Promise<StyleSpecification> {
  const topo = topographicStyle()
  try {
    const response = await fetch(LIBERTY_STYLE, { signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]) })
    if (!response.ok) return topo
    const liberty: StyleSpecification = await response.json()
    const visibleLayers = liberty.layers.filter((layer) => layer.layout?.visibility !== 'none')
    const raster = topo.layers.find((layer) => layer.type === 'raster')
    if (!raster) return topo
    return {
      ...liberty,
      metadata: { [libertyLayerList]: visibleLayers.map((layer) => layer.id) },
      sources: { ...liberty.sources, ...topo.sources },
      layers: [
        ...liberty.layers,
        { ...raster, layout: { ...raster.layout, visibility: 'none' } },
      ],
    }
  } catch {
    return topo
  }
}

export function showTopographicBasemap(map: Map, enabled: boolean) {
  const metadata = map.getStyle().metadata as { [libertyLayerList]?: string[] } | undefined
  const libertyLayers = metadata?.[libertyLayerList]
  if (!libertyLayers) return
  for (const id of libertyLayers) map.setLayoutProperty(id, 'visibility', enabled ? 'none' : 'visible')
  map.setLayoutProperty(topoLayer, 'visibility', enabled ? 'visible' : 'none')
}
