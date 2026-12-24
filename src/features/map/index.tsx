import { lazy, Suspense } from 'react'
import type { ComponentProps } from 'react'
import { TerrainControls } from './terrain'

const Canvas = lazy(() => import('./canvas').then((module) => ({ default: module.MapCanvas })))

export function TrailMap(props: ComponentProps<typeof Canvas>) {
  return <Suspense fallback={<div className="map-shell map-fallback" role="status">Loading map…</div>}><Canvas {...props}>{(map) => <>{map && <TerrainControls map={map} />}{props.children?.(map)}</>}</Canvas></Suspense>
}
