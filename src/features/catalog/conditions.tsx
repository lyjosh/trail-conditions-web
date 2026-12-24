import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ChevronDown, CloudSun } from 'lucide-react'
import type { Units } from '../../api/accounts'
import { catalog } from '../../api/catalog'
import { Status } from '../../components/ui'

const overallLabel = {
  lower_concern: 'Lower estimated concern',
  elevated_concern: 'Elevated estimated concern',
  high_concern: 'High estimated concern',
  insufficient_data: 'Insufficient data',
}

function pacificTime(value: string) {
  return new Intl.DateTimeFormat('en-US', {
    month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZone: 'America/Los_Angeles', timeZoneName: 'short',
  }).format(new Date(value))
}

function temperature(value: number | null, units: Units) {
  if (value === null) return 'Unavailable'
  return units === 'metric' ? `${Math.round(value)}°C` : `${Math.round((value * 9 / 5) + 32)}°F`
}

function ConditionsSnapshot({ slug, units }: { slug: string; units: Units }) {
  const weather = useQuery(catalog.weather(slug))
  const conditions = useQuery(catalog.conditions(slug))
  const observation = weather.data?.current_station_observation
  const snapshot = conditions.data

  return (
    <div className="conditions-body">
      {weather.isPending ? <Status>Loading station observations…</Status> : observation ? (
        <div className="conditions-section">
          <h3>Station observation</h3>
          <strong>{temperature(observation.temperature_c, units)}</strong>
          {observation.description && <p>{observation.description}</p>}
          <p className="muted">{weather.data?.station?.name ?? 'National Weather Service'} · {pacificTime(observation.observed_at)}</p>
        </div>
      ) : <Status>Station observations are unavailable.</Status>}
      {conditions.isPending ? <Status>Loading trail estimates…</Status> : snapshot ? (
        <div className="conditions-section">
          <h3>Trailhead estimates</h3>
          <p>{overallLabel[snapshot.overall]}</p>
          <p className="muted">Confidence {snapshot.confidence.level} · {pacificTime(snapshot.estimated_at)}</p>
          <dl className="condition-risks">
            {(['ice', 'snow', 'mud'] as const).map((kind) => (
              <div key={kind}><dt>{kind}</dt><dd>{snapshot.trailhead[kind].level === 'unknown' ? 'Unavailable' : snapshot.trailhead[kind].level}</dd></div>
            ))}
            <div><dt>Wind</dt><dd>{snapshot.nearby_wind_exposure.risk.level === 'unknown' ? 'Unavailable' : snapshot.nearby_wind_exposure.risk.level}</dd></div>
          </dl>
        </div>
      ) : <Status>Trail estimates are unavailable.</Status>}
    </div>
  )
}

export function ConditionsPanel({ slug, units }: { slug: string; units: Units }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="card conditions-card" onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary><span><CloudSun size={21} aria-hidden /> Weather and estimated conditions</span><ChevronDown size={19} aria-hidden /></summary>
      {open && <ConditionsSnapshot slug={slug} units={units} />}
    </details>
  )
}
