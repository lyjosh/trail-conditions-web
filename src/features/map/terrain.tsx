import { useEffect, useState } from 'react'
import type { Map, RasterDEMSourceSpecification } from 'maplibre-gl'
import { Layers2, Mountain } from 'lucide-react'
import { Button, Status } from '../../components/ui'
import { showTopographicBasemap } from './config'

const terrainSource = 'terrain-elevation'
const shadeSource = 'relief-elevation'
const shadeLayer = 'terrain-relief'
const tileUrl = import.meta.env.VITE_TERRAIN_TILES ||
  'https://elevation-tiles-prod.s3.amazonaws.com/terrarium/{z}/{x}/{y}.png'
const configured = tileUrl !== 'off'

function demSource(): RasterDEMSourceSpecification {
  return {
    type: 'raster-dem',
    tiles: [tileUrl],
    tileSize: 256,
    maxzoom: 15,
    encoding: import.meta.env.VITE_TERRAIN_ENCODING === 'mapbox' ? 'mapbox' : 'terrarium',
    attribution: import.meta.env.VITE_TERRAIN_ATTRIBUTION
      ? import.meta.env.VITE_TERRAIN_ATTRIBUTION.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      : '<a href="https://registry.opendata.aws/terrain-tiles/">Mapzen terrain</a>',
  }
}

function flat(map: Map) {
  map.setTerrain(null)
  if (map.getLayer(shadeLayer)) map.setLayoutProperty(shadeLayer, 'visibility', 'none')
  showTopographicBasemap(map, false)
  map.jumpTo({ pitch: 0 })
}

export function TerrainControls({ map }: { map: Map }) {
  const [active, setActive] = useState(false)
  const [broken, setBroken] = useState(false)
  const [pitch, setPitch] = useState(0)

  useEffect(() => {
    if (!configured) return
    if (!map.getSource(terrainSource)) map.addSource(terrainSource, demSource())
    if (!map.getSource(shadeSource)) map.addSource(shadeSource, demSource())
    if (!map.getLayer(shadeLayer)) map.addLayer({
      id: shadeLayer, type: 'hillshade', source: shadeSource, minzoom: 6,
      layout: { visibility: 'none' },
      paint: {
        'hillshade-exaggeration': 0.21,
        'hillshade-shadow-color': '#254032',
        'hillshade-highlight-color': '#faf1db',
      },
    })
    const onPitch = () => setPitch(Math.round(map.getPitch()))
    const pitchSubscription = map.on('pitchend', onPitch)
    const errors = map.on('error', (event) => {
      if (!map.getTerrain()) return
      const source = 'sourceId' in event ? event.sourceId : undefined
      if (source !== terrainSource && source !== shadeSource) return
      flat(map)
      setActive(false)
      setBroken(true)
    })
    return () => { pitchSubscription.unsubscribe(); errors.unsubscribe() }
  }, [map])

  function switchMode(enable: boolean) {
    if (!enable) {
      flat(map)
      setActive(false)
      return
    }
    setBroken(false)
    try {
      showTopographicBasemap(map, true)
      map.setTerrain({ source: terrainSource, exaggeration: 1.18 })
      map.setLayoutProperty(shadeLayer, 'visibility', 'visible')
      map.easeTo({ pitch: 53, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500 })
      setActive(true)
    } catch {
      flat(map)
      setActive(false)
      setBroken(true)
    }
  }

  return (
    <div className="terrain-controls">
      <div className="segments terrain-segments" role="group" aria-label="Map view">
        <button type="button" aria-pressed={!active} onClick={() => switchMode(false)}>
          <Layers2 size={16} aria-hidden /> 2D
        </button>
        <button type="button" aria-pressed={active} onClick={() => switchMode(true)} disabled={!configured}>
          <Mountain size={17} aria-hidden /> 3D
        </button>
      </div>
      {active && (
        <label className="pitch-control">
          <span>Map pitch</span>
          <input type="range" min={0} max={65} value={pitch} aria-valuetext={`${pitch} degrees`} onChange={(event) => {
            const next = Number(event.target.value)
            setPitch(next)
            map.jumpTo({ pitch: next })
          }} />
          <span aria-hidden>{pitch}°</span>
        </label>
      )}
      <details className="map-movement">
        <summary>Move map</summary>
        <div role="group" aria-label="Map movement">
          {([
            ['Pan up', '↑', [0, -100]], ['Pan left', '←', [-100, 0]],
            ['Pan right', '→', [100, 0]], ['Pan down', '↓', [0, 100]],
          ] as const).map(([name, symbol, [x, y]]) => <Button key={name} tone="secondary" aria-label={name}
            onClick={() => map.panBy([x, y], { duration: 0 })}>{symbol}</Button>)}
          <Button tone="secondary" aria-label="Rotate map counterclockwise" onClick={() => map.jumpTo({ bearing: map.getBearing() - 30 })}>↶</Button>
          <Button tone="secondary" aria-label="Rotate map clockwise" onClick={() => map.jumpTo({ bearing: map.getBearing() + 30 })}>↷</Button>
        </div>
      </details>
      {broken && <Status>Elevation tiles unavailable. The 2D map is active.</Status>}
    </div>
  )
}
