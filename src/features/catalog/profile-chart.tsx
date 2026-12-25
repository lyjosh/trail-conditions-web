import { useId, useMemo } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { Units } from '../../api/accounts'
import type { ElevationProfile } from '../../api/catalog'
import { altitudeUnit, altitudeValue, distanceUnit, distanceValue } from './format'

export function ProfileChart({ profile, units }: { profile: ElevationProfile; units: Units }) {
  const fillId = useId()
  const points = useMemo(() => profile.samples.map((sample) => ({
    distance: distanceValue(sample.distance_m / 1000, units),
    elevation: altitudeValue(sample.elevation_m, units),
  })), [profile.samples, units])

  return (
    <div className="elevation-chart" aria-label="Elevation versus route distance" role="group">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={points} accessibilityLayer margin={{ top: 12, right: 18, left: 5, bottom: 2 }}>
          <defs>
            <linearGradient id={fillId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="var(--forest)" stopOpacity={0.35} />
              <stop offset="100%" stopColor="var(--forest)" stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="var(--line)" strokeDasharray="4 4" />
          <XAxis type="number" dataKey="distance" domain={[0, 'dataMax']} tickCount={6} axisLine={false} tickLine={false}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            tickFormatter={(value: number) => `${Number(value.toFixed(1))} ${distanceUnit(units)}`} />
          <YAxis type="number" domain={['dataMin - 15', 'dataMax + 15']} width={64} axisLine={false} tickLine={false}
            tick={{ fill: 'var(--muted)', fontSize: 11 }}
            tickFormatter={(value: number) => `${Math.round(value).toLocaleString()} ${altitudeUnit(units)}`} />
          <Tooltip
            contentStyle={{ background: 'var(--surface)', color: 'var(--ink)', border: '1px solid var(--line)', borderRadius: 8 }}
            labelFormatter={(value) => `${Number(value).toFixed(2)} ${distanceUnit(units)} along route`}
            formatter={(value) => [`${Math.round(Number(value)).toLocaleString()} ${altitudeUnit(units)}`, 'Elevation']}
          />
          <Area type="linear" dataKey="elevation" stroke="var(--forest)" strokeWidth={2.5}
            fill={`url(#${fillId})`} baseValue="dataMin" isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
