import type { Selection } from '../catalog/selection'
import type { MapFilters, SearchArea } from '../catalog/explore-search'
import { MapCanvas } from './canvas'
import { MapLayers } from './layers'
import { TerrainControls } from './terrain'

export interface CatalogMapProps {
  selection: Selection | null
  onSelect?: (selection: Selection | null) => void
  viewport?: boolean
  label?: string
  area?: SearchArea
  filters?: MapFilters
  onSearchArea?: (area: SearchArea) => void
}

export function MapView({ label, ...props }: CatalogMapProps) {
  return <MapCanvas label={label}>{(map) => map && <>
    <TerrainControls map={map} />
    <MapLayers map={map} {...props} />
  </>}</MapCanvas>
}
