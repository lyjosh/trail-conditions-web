import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AttributionControl, Map as LibreMap, NavigationControl } from 'maplibre-gl'
import { MapPinned } from 'lucide-react'
import { Status } from '../../components/ui'
import { BASEMAP, loadMapStyle, washingtonBounds } from './config'
import 'maplibre-gl/dist/maplibre-gl.css'

export function MapCanvas({ children, label = 'Topographic map of Washington' }:
  { children?: (map: LibreMap | null) => ReactNode; label?: string }) {
  const container = useRef<HTMLDivElement>(null)
  const [map, setMap] = useState<LibreMap | null>(null)
  const [failed, setFailed] = useState(false)
  const [tileError, setTileError] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    let dispose: (() => void) | undefined
    void loadMapStyle(controller.signal).then((style) => {
      if (controller.signal.aborted || !container.current) return
      let instance: LibreMap
      try {
        instance = new LibreMap({
          container: container.current,
          style,
          bounds: washingtonBounds,
          fitBoundsOptions: { padding: 28, animate: false },
          minZoom: 3.5,
          maxZoom: 18,
          maxPitch: 65,
          renderWorldCopies: false,
          attributionControl: false,
        })
      } catch {
        queueMicrotask(() => setFailed(true))
        return
      }
      instance.addControl(new NavigationControl({ visualizePitch: true }), 'top-right')
      instance.addControl(new AttributionControl({ compact: false }), 'bottom-right')
      instance.once('load', () => setMap(instance))
      instance.on('error', (event) => {
        if ('sourceId' in event && event.sourceId === BASEMAP) setTileError(true)
      })
      instance.on('sourcedata', (event) => {
        if (event.sourceId === BASEMAP && event.isSourceLoaded && event.sourceDataType === 'content') setTileError(false)
      })
      const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(() => instance.resize()) : null
      observer?.observe(container.current)
      dispose = () => {
        observer?.disconnect()
        instance.remove()
        setMap(null)
      }
    })
    return () => { controller.abort(); dispose?.() }
  }, [])

  return (
    <section className="map-shell" aria-label={label} data-map-ready={map !== null}>
      <div className="map-engine" ref={container} aria-hidden={failed} />
      {failed ? <div className="map-fallback">
        <MapPinned size={32} aria-hidden />
        <h2>Interactive map unavailable</h2>
        <p>Browse the trail list for locations and route details.</p>
      </div> : <>
        {!map && <div className="map-message"><Status>Loading map…</Status></div>}
        {map && tileError && <div className="map-message"><Status kind="error">Basemap tiles are temporarily unavailable.</Status></div>}
        {children?.(map)}
      </>}
    </section>
  )
}
