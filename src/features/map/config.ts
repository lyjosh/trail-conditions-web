import type { LngLatBoundsLike, StyleSpecification } from 'maplibre-gl'

export const BASEMAP = 'topographic-basemap'
export const washingtonBounds: LngLatBoundsLike = [[-124.92, 45.46], [-116.76, 49.12]]

function plainAttribution(value: string) {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

export function mapStyle(): StyleSpecification {
  const url = import.meta.env.VITE_BASEMAP_TILES ||
    'https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer/tile/{z}/{y}/{x}'
  const attribution = import.meta.env.VITE_BASEMAP_ATTRIBUTION
    ? plainAttribution(import.meta.env.VITE_BASEMAP_ATTRIBUTION)
    : '<a href="https://basemap.nationalmap.gov/arcgis/rest/services/USGSTopo/MapServer">USGS The National Map</a>'
  return {
    version: 8,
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
      { id: 'topographic-map', type: 'raster', source: BASEMAP, paint: {
        'raster-saturation': -0.18,
        'raster-contrast': 0.03,
      } },
    ],
  }
}
