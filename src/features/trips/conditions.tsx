import { useId } from 'react'
import type { Units } from '../../api/accounts'
import type { TripConditions } from '../../api/trips'
import { Card, Status } from '../../components/ui'
import { distanceValue, temperatureText } from '../catalog/format'
import { dateLabel, observationLabel, timeLabel } from './dates'

const warningLabel = {
  official_access: 'Official access report',
  condition_estimate: 'Trail hazard estimate',
  data_availability: 'Data availability',
  daylight: 'Daylight estimate',
}
const severityLabel = { info: 'Information', caution: 'Caution', critical: 'Critical' }
const accessLabel = {
  reported_open: 'Reported open', reported_closed: 'Reported closed', variable: 'Variable access', unknown: 'Unknown',
}
const sourceLabel = {
  available: 'Official report available', partial: 'Partial official report',
  unavailable: 'Official report unavailable', unsupported: 'No supported official report for this trail',
}
const forecasts = {
  available: null,
  unavailable: 'Hourly forecast unavailable.',
  out_of_range: 'No hourly forecast covers this plan.',
  stale: 'This hourly forecast is stale.',
  unconfirmed: 'Forecast freshness is unconfirmed.',
}
const forecastSummary = {
  available: 'Hourly forecast available',
  unavailable: 'Unavailable',
  out_of_range: 'Outside the forecast window',
  stale: 'Stale',
  unconfirmed: 'Freshness unconfirmed',
}
const hazardSummary = {
  lower_concern: 'Lower estimated concern',
  elevated_concern: 'Elevated estimated concern',
  high_concern: 'High estimated concern',
  insufficient_data: 'Insufficient data',
}
const components = {
  nws_station: 'NWS station', nws_current: 'NWS current observations', nws_history: 'NWS station history',
  usgs_elevation: 'USGS elevation', usda_snowpack: 'USDA snowpack',
}

function windText(min: number | null, max: number | null, units: Units) {
  if (min === null && max === null) return 'Unavailable'
  const speeds = [...new Set([min, max].filter((speed) => speed !== null).map((speed) => Math.round(distanceValue(speed, units))))]
  return `${speeds.join('–')} ${units === 'metric' ? 'km/h' : 'mph'}`
}

function snowText(value: number | null, units: Units) {
  if (value === null) return 'Unavailable'
  return units === 'metric' ? `${Math.round(value)} mm` : `${(value / 25.4).toFixed(1)} in`
}

function riskLabel(level: string) {
  return level === 'unknown' ? 'Unavailable' : level
}

function Snapshot({ data, units }: { data: TripConditions; units: Units }) {
  const { current, estimate, access } = data
  const observation = current?.observation
  const snow = current?.snowpack
  const freshness = estimate?.data_freshness

  return <div className="conditions-grid">
    <div className="conditions-section">
      <h3>Current station weather</h3>
      {observation ? <>
        <p><strong>{temperatureText(observation.temperature_c, units)}</strong>{observation.description && ` · ${observation.description}`}</p>
        <p>Wind {windText(observation.wind_speed_kmh, observation.wind_speed_kmh, units)}</p>
        <p className="muted">NWS{current.station && ` · ${current.station.name ?? current.station.identifier}`} · {observationLabel(observation.observed_at)}</p>
        {freshness && freshness.current_observation.status !== 'fresh' && <p>Observation freshness {freshness.current_observation.status}.</p>}
      </> : <p>Station observations unavailable.</p>}
      {current && <p className="muted">Weather snapshot {observationLabel(current.as_of)}</p>}
      {Boolean(current?.unavailable_components.length) && <p className="muted">
        Unavailable data · {current?.unavailable_components.map((item) => components[item]).join(', ')}
      </p>}
      <h3>Nearby snowpack</h3>
      {snow ? <>
        <p>Depth {snowText(snow.snow_depth_mm, units)} · Water equivalent {snowText(snow.snow_water_equivalent_mm, units)}</p>
        <p className="muted">USDA NRCS · {snow.station_name} · {dateLabel(snow.observed_on)}
          {freshness && freshness.nearby_snowpack.status !== 'fresh' && ` · ${freshness.nearby_snowpack.status}`}
        </p>
      </> : <p>Nearby snowpack unavailable.</p>}
    </div>
    <div className="conditions-section">
      <h3>Estimated trail hazards</h3>
      {estimate ? <>
        <p>Confidence <strong>{estimate.confidence.level}</strong> · {observationLabel(estimate.estimated_at)}</p>
        <p className="muted">{estimate.confidence.reason}</p>
        <table className="hazard-table">
          <thead><tr><th scope="col">Surface</th><th scope="col">Trailhead</th><th scope="col">High point</th></tr></thead>
          <tbody>{(['snow', 'ice', 'mud'] as const).map((hazard) => <tr key={hazard}>
            <th scope="row">{hazard}</th><td>{riskLabel(estimate.trailhead[hazard].level)}</td>
            <td>{riskLabel(estimate.high_point[hazard].level)}</td>
          </tr>)}</tbody>
        </table>
        <p>Nearby wind exposure · {riskLabel(estimate.nearby_wind_exposure.risk.level)}</p>
      </> : <p>Trail hazard estimates unavailable.</p>}
    </div>
    <div className="conditions-section">
      <h3>Official vehicle access</h3>
      {access ? <>
        <p><strong>{accessLabel[access.status]}</strong> · {sourceLabel[access.source_status]}</p>
        <p className="muted">Checked {observationLabel(access.checked_at)}</p>
        {access.roads.length > 0 && <ul>{access.roads.map((road) => <li key={road.name}>
          {road.name} · {accessLabel[road.status]}{road.reported_on && ` · ${dateLabel(road.reported_on)}`}
          {road.report_text && <p className="muted">{road.report_text}</p>}
        </li>)}</ul>}
        {access.source_url && <a className="source-link" href={access.source_url}>Land manager road report</a>}
      </> : <p>Official vehicle access unavailable.</p>}
    </div>
  </div>
}

function Forecast({ data, units }: { data: TripConditions; units: Units }) {
  const { forecast, plan } = data
  const status = forecasts[plan.forecast_status]
  const label = plan.planned_on
    ? `Hourly forecast for ${dateLabel(plan.planned_on)}`
    : 'Hourly forecast for the next 24 hours'
  const periods = plan.planned_on ? forecast?.periods : forecast?.periods.slice(0, 24)
  const temperatures = periods?.flatMap((period) => period.temperature_c === null ? [] : [period.temperature_c]) ?? []
  const min = Math.min(0, ...temperatures)
  const limit = Math.max(1, ...temperatures) - min
  return <div className="conditions-section">
    <h3>{label}</h3>
    {status && <Status>{status}</Status>}
    {forecast && periods && periods.length > 0 && <>
      <p className="muted">National Weather Service · {forecast.updated_at ? `Updated ${observationLabel(forecast.updated_at)}` : 'Update time unavailable'}</p>
      {temperatures.length > 0 && <div className="forecast-scroll" tabIndex={0} role="region" aria-label="Hourly temperature chart">
        <div className="forecast-chart" aria-hidden="true">
          {periods.map((period) => <div className="forecast-column" key={period.starts_at}>
            <span>{period.temperature_c === null ? '—' : temperatureText(period.temperature_c, units)}</span>
            <div className="forecast-track">
              {period.temperature_c !== null && <span className="forecast-bar"
                style={{ height: `${12 + 88 * (period.temperature_c - min) / limit}%` }} />}
            </div>
            <time dateTime={period.starts_at}>{timeLabel(period.starts_at)}</time>
          </div>)}
        </div>
      </div>}
      <details className="forecast-table">
        <summary>Hourly forecast details</summary>
        <ul>{periods.map((period) => <li key={period.starts_at}>
          <strong>{observationLabel(period.starts_at)}</strong> · {temperatureText(period.temperature_c, units)}
          {period.description && ` · ${period.description}`}
          <p className="muted">Precipitation {period.precipitation_probability_pct === null ? 'unavailable' : `${period.precipitation_probability_pct}%`} · Wind {windText(period.wind_speed_min_kmh, period.wind_speed_max_kmh, units)}
            {period.wind_direction && ` ${period.wind_direction}`}</p>
        </li>)}</ul>
      </details>
    </>}
  </div>
}

export function TripWeather({ data, units }: { data: TripConditions; units: Units }) {
  const { plan, access, forecast, estimate, same_day_advice: advice } = data
  const window = plan.daylight_window
  const todayWindow = advice?.start_window
  const label = useId()
  const freshness = estimate?.data_freshness
  return <Card className="trip-weather" aria-labelledby={label}>
    <div className="trip-row"><h2 id={label}>Conditions and daylight</h2>
      <p className="muted">Checked {observationLabel(data.checked_at)}</p></div>
    <dl className="trip-conditions-summary">
      <div><dt>Vehicle access now</dt><dd>{access ? accessLabel[access.status] : 'Unavailable'}</dd>
        {access && <dd className="muted">{sourceLabel[access.source_status]} · Checked {observationLabel(access.checked_at)}</dd>}</div>
      <div><dt>{plan.planned_on ? `Forecast for ${dateLabel(plan.planned_on)}` : 'Next 24 hours'}</dt>
        <dd>{forecastSummary[plan.forecast_status]}</dd>
        {forecast?.updated_at && <dd className="muted">Updated {observationLabel(forecast.updated_at)}</dd>}</div>
      <div><dt>Estimated hazards now</dt><dd>{estimate ? hazardSummary[estimate.overall] : 'Unavailable'}</dd>
        {estimate && <dd className="muted">Confidence {estimate.confidence.level} · {observationLabel(estimate.estimated_at)}</dd>}</div>
      <div><dt>Observation freshness</dt>
        <dd>{freshness ? `Station: ${freshness.current_observation.status} · Snowpack: ${freshness.nearby_snowpack.status}` : 'Unconfirmed'}</dd></div>
    </dl>
    {plan.warnings.length > 0 && <ul className="trip-warnings" aria-label="Trip warnings">
      {plan.warnings.map((warning) => <li key={warning.code} data-severity={warning.severity}>
        <strong>{severityLabel[warning.severity]} · {warningLabel[warning.kind]}</strong><p>{warning.message}</p>
      </li>)}
    </ul>}
    <div className="conditions-section">
      <h3>{plan.planned_on ? `Daylight for ${dateLabel(plan.planned_on)}` : 'Daylight planning'}</h3>
      <p>Estimated moving time · {plan.estimated_moving_minutes} minutes at your saved pace, excluding breaks.</p>
      {plan.daylight ? <p>Sunrise {plan.daylight.sunrise_at ? timeLabel(plan.daylight.sunrise_at) : 'unavailable'}
        {' · '}Sunset {plan.daylight.sunset_at ? timeLabel(plan.daylight.sunset_at) : 'unavailable'}</p>
        : <p>{plan.planned_on ? 'Sunrise and sunset unavailable.' : 'Save a date to estimate your daylight window.'}</p>}
      {window ? <p>Daylight-only start estimate · {timeLabel(window.earliest_start_at)} to {timeLabel(window.latest_start_at)}
        {' · '}Finish by {timeLabel(window.finish_by_at)} with a {window.daylight_buffer_minutes}-minute daylight buffer.</p>
        : plan.planned_on && <p>Buffered daylight window unavailable.</p>}
      {advice && (todayWindow ? <p>Today’s conditions-informed start estimate · {timeLabel(todayWindow.earliest_start_at)} to {timeLabel(todayWindow.latest_start_at)}.</p>
        : <p>Today’s conditions-informed start estimate unavailable.</p>)}
    </div>
    <Forecast data={data} units={units} />
    <details className="conditions-evidence">
      <summary>Current weather, hazards and access details</summary>
      <p className="muted">Nearby weather, trail estimates and access reports describe current conditions. Check again before departure.</p>
      <Snapshot data={data} units={units} />
    </details>
  </Card>
}
