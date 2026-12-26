import type { Units } from '../../api/accounts'

const milesPerKm = 0.621371192
const feetPerMeter = 3.280839895
const whole = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const decimal = new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 })

export const distanceValue = (km: number, units: Units) => units === 'metric' ? km : km * milesPerKm
export const altitudeValue = (meters: number, units: Units) => units === 'metric' ? meters : meters * feetPerMeter
export const distanceUnit = (units: Units) => units === 'metric' ? 'km' : 'mi'
export const altitudeUnit = (units: Units) => units === 'metric' ? 'm' : 'ft'
export const distanceInKm = (distance: number, units: Units) => units === 'metric' ? distance : distance / milesPerKm
export const altitudeInMeters = (elevation: number, units: Units) => units === 'metric' ? elevation : elevation / feetPerMeter

export function distanceText(km: number, units: Units) {
  return `${decimal.format(distanceValue(km, units))} ${distanceUnit(units)}`
}

export function elevationText(meters: number | null, units: Units) {
  return meters === null ? 'Unavailable' : `${whole.format(altitudeValue(meters, units))} ${altitudeUnit(units)}`
}

export const routeLabels = { loop: 'Loop', out_and_back: 'Out & back', point_to_point: 'Point to point' }
export const difficultyLabels = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' }

export function temperatureText(value: number | null, units: Units) {
  if (value === null) return 'Unavailable'
  return units === 'metric' ? `${Math.round(value)}°C` : `${Math.round((value * 9 / 5) + 32)}°F`
}
