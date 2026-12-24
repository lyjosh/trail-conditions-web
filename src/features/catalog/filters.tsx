import { useState, type FormEvent } from 'react'
import type { Units } from '../../api/accounts'
import type { TrailSearch } from '../../api/catalog'
import { Button, Dialog, Field, Status } from '../../components/ui'
import { altitudeInMeters, altitudeUnit, altitudeValue, distanceInKm, distanceUnit, distanceValue } from './format'

export type TrailFilters = Pick<TrailSearch,
  'region' | 'min_distance_km' | 'max_distance_km' | 'min_elevation_gain_m' | 'max_elevation_gain_m' | 'difficulty' | 'route_type'>

function optionalNumber(form: FormData, name: string) {
  const value = String(form.get(name) ?? '').trim()
  return value ? Number(value) : undefined
}

export function FiltersDialog({ value, units, onApply, onClose }:
  { value: TrailFilters; units: Units; onApply: (next: TrailFilters) => void; onClose: () => void }) {
  const [invalid, setInvalid] = useState(false)

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const lowDistance = optionalNumber(form, 'distance_min')
    const highDistance = optionalNumber(form, 'distance_max')
    const lowGain = optionalNumber(form, 'gain_min')
    const highGain = optionalNumber(form, 'gain_max')
    if ((lowDistance ?? 0) > (highDistance ?? Infinity) || (lowGain ?? 0) > (highGain ?? Infinity)) {
      setInvalid(true)
      return
    }
    onApply({
      region: String(form.get('region') ?? '').trim() || undefined,
      min_distance_km: lowDistance === undefined ? undefined : distanceInKm(lowDistance, units),
      max_distance_km: highDistance === undefined ? undefined : distanceInKm(highDistance, units),
      min_elevation_gain_m: lowGain === undefined ? undefined : Math.round(altitudeInMeters(lowGain, units)),
      max_elevation_gain_m: highGain === undefined ? undefined : Math.round(altitudeInMeters(highGain, units)),
      difficulty: (form.get('difficulty') || undefined) as TrailFilters['difficulty'],
      route_type: (form.get('route_type') || undefined) as TrailFilters['route_type'],
    })
  }

  const distance = (value?: number | null) => value == null ? '' : Number(distanceValue(value, units).toFixed(2))
  const gain = (value?: number | null) => value == null ? '' : Number(altitudeValue(value, units).toFixed(2))
  return (
    <Dialog title="Trail filters" open onClose={onClose}>
      <form onSubmit={apply} className="form-stack">
        <Field label="Region"><input className="control" name="region" defaultValue={value.region ?? ''} placeholder="e.g. Mount Rainier" maxLength={120} /></Field>
        <div className="filter-fields">
          <Field label={`Min. distance (${distanceUnit(units)})`}><input className="control" name="distance_min" type="number" min="0" step="any" defaultValue={distance(value.min_distance_km)} /></Field>
          <Field label={`Max. distance (${distanceUnit(units)})`}><input className="control" name="distance_max" type="number" min=".01" step="any" defaultValue={distance(value.max_distance_km)} /></Field>
          <Field label={`Min. gain (${altitudeUnit(units)})`}><input className="control" name="gain_min" type="number" min="0" step="any" defaultValue={gain(value.min_elevation_gain_m)} /></Field>
          <Field label={`Max. gain (${altitudeUnit(units)})`}><input className="control" name="gain_max" type="number" min="0" step="any" defaultValue={gain(value.max_elevation_gain_m)} /></Field>
          <Field label="Difficulty"><select className="control" name="difficulty" defaultValue={value.difficulty ?? ''}>
            <option value="">Any difficulty</option><option value="easy">Easy</option><option value="moderate">Moderate</option><option value="hard">Hard</option>
          </select></Field>
          <Field label="Route type"><select className="control" name="route_type" defaultValue={value.route_type ?? ''}>
            <option value="">Any route</option><option value="loop">Loop</option><option value="out_and_back">Out &amp; back</option><option value="point_to_point">Point to point</option>
          </select></Field>
        </div>
        {invalid && <Status kind="error">Enter a maximum at least as large as its minimum.</Status>}
        <div className="filter-actions"><Button tone="plain" onClick={() => onApply({})}>Clear filters</Button><Button type="submit">Apply filters</Button></div>
      </form>
    </Dialog>
  )
}
