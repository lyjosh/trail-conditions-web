import { lazy, Suspense } from 'react'
import type { CatalogMapProps } from './map-view'

const LazyMapView = lazy(() => import('./map-view').then((module) => ({ default: module.MapView })))

export function CatalogMap(props: CatalogMapProps) {
  return <Suspense fallback={<div className="map-shell map-fallback" role="status">Loading map…</div>}><LazyMapView {...props} /></Suspense>
}
