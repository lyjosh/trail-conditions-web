import { lazy, Suspense } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Mountain, Route, TrendingUp } from 'lucide-react'
import type { Units } from '../../api/accounts'
import { catalog } from '../../api/catalog'
import { errorMessage } from '../../api/client'
import { Button, Card, Status } from '../../components/ui'
import { distanceText, elevationText } from './format'

const ProfileChart = lazy(() => import('./profile-chart').then((module) => ({ default: module.ProfileChart })))

export function ElevationSection({ slug, units }: { slug: string; units: Units }) {
  const profile = useQuery(catalog.profile(slug))
  const data = profile.data
  return (
    <Card className="elevation-card" aria-label="Elevation profile">
      <h2>Elevation profile</h2>
      {profile.isPending ? <Status>Loading elevation samples…</Status>
        : profile.error ? <><Status kind="error">{errorMessage(profile.error)}</Status>
          <Button tone="secondary" onClick={() => void profile.refetch()}>Try again</Button></>
        : data && data.samples.length > 1 ? (
          <>
            <dl className="profile-stats">
              <div><dt><Route size={16} aria-hidden /> Mapped distance</dt><dd>{distanceText(data.distance_m / 1000, units)}</dd></div>
              <div><dt><TrendingUp size={16} aria-hidden /> Estimated gain</dt><dd>{elevationText(data.gain_m, units)}</dd></div>
              <div><dt><Mountain size={16} aria-hidden /> Sampled high point</dt><dd>{elevationText(data.max_elevation_m, units)}</dd></div>
            </dl>
            <Suspense fallback={<Status>Loading chart…</Status>}><ProfileChart profile={data} units={units} /></Suspense>
            <p className="profile-note">Terrain estimates sampled every {elevationText(data.spacing_m, units)} along the mapped route. <a href={data.provenance.source_url} className="source-link">{data.provenance.source}</a></p>
          </>
        ) : <Status>An elevation profile is unavailable for this trail.</Status>}
    </Card>
  )
}
