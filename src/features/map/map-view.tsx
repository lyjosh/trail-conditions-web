import type { Selection } from '../catalog/selection'
import { MapCanvas } from './canvas'
import { MapLayers } from './layers'
import { TerrainControls } from './terrain'

export interface CatalogMapProps {
  selection: Selection | null
  onSelect?: (selection: Selection | null) => void
  viewport?: boolean
  label?: string
}

export function MapView({ label, ...props }: CatalogMapProps) {
  return <MapCanvas label={label}>{(map) => map && <>
    <TerrainControls map={map} />
    <MapLayers map={map} {...props} />
  </>}</MapCanvas>
}
