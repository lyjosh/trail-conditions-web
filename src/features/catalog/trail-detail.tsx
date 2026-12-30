import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowUpRight, Backpack, MapPin, Mountain, Route, TrendingUp } from 'lucide-react'
import { Link, useLocation, useParams } from 'react-router'
import { accountQuery, type Units } from '../../api/accounts'
import { catalog } from '../../api/catalog'
import { errorMessage, isStatus } from '../../api/client'
import { Button, Card, Status, buttonClass } from '../../components/ui'
import { CatalogMap } from '../map'
import { ConditionsPanel } from './conditions'
import { ElevationSection } from './elevation'
import { difficultyLabels, distanceText, elevationText, routeLabels } from './format'
import type { Selection } from './selection'

export function TrailDetailPage() {
  const slug = useParams().slug ?? ''
  const { state } = useLocation()
  const exploreSearch = typeof state?.exploreSearch === 'string' ? state.exploreSearch : ''
  const account = useQuery(accountQuery)
  const trail = useQuery(catalog.trail(slug))
  const route = useQuery(catalog.route(slug))
  const summary = useQuery({
    ...catalog.trails({ q: trail.data?.name ?? '', limit: 100 }),
    enabled: Boolean(trail.data),
  })
  const difficulty = summary.data?.items.find((item) => item.slug === slug)
  const [unitOverride, setUnitOverride] = useState<Units | null>(null)
  const units = unitOverride ?? account.data?.units ?? 'imperial'
  const selection = useMemo<Selection | null>(() => trail.data ? {
    kind: 'trailhead', slug: trail.data.slug, name: trail.data.name,
    coordinates: [trail.data.longitude, trail.data.latitude],
  } : null, [trail.data])
  const destination = `/trips?trail=${encodeURIComponent(slug)}`

  return (
    <div className="page trail-page">
      <Link className="back-link" to={{ pathname: '/', search: exploreSearch }}><ArrowLeft size={17} aria-hidden /> Explore trails</Link>
      {trail.isPending ? <Status>Loading trail…</Status> : trail.error || !trail.data ? (
        <div className="detail-notice">
          <h1>{isStatus(trail.error, 404) ? 'Trail not found' : 'Trail unavailable'}</h1>
          <Status kind="error">{errorMessage(trail.error)}</Status>
          {!isStatus(trail.error, 404) && <Button tone="secondary" onClick={() => void trail.refetch()}>Try again</Button>}
        </div>
      ) : <>
        <div className="trail-heading">
          <div><p className="trail-region"><MapPin size={17} aria-hidden /> {trail.data.region}</p><h1>{trail.data.name}</h1></div>
          {account.data ? (
            <Link to={destination} className={buttonClass()}><Backpack size={17} aria-hidden /> Add to Trip</Link>
          ) : (
            <Link to="/login" state={{ next: destination }} className={buttonClass()}><Backpack size={17} aria-hidden /> Sign in to plan</Link>
          )}
        </div>
        <div className="trail-grid">
          <div className="trail-summary">
            <Card className="trail-facts" aria-label="Trail statistics">
              <div className="fact-heading">
                <h2>Trail overview</h2>
                <div className="segments" role="group" aria-label="Display units">
                  <button type="button" aria-label="mi / ft (miles and feet)" aria-pressed={units === 'imperial'} onClick={() => setUnitOverride('imperial')}>mi / ft</button>
                  <button type="button" aria-label="km / m (kilometers and meters)" aria-pressed={units === 'metric'} onClick={() => setUnitOverride('metric')}>km / m</button>
                </div>
              </div>
              <dl className="trail-stats">
                <div><dt><Route size={16} aria-hidden /> Published distance</dt><dd>{distanceText(trail.data.distance_km, units)}</dd></div>
                <div><dt><TrendingUp size={16} aria-hidden /> Published gain</dt><dd>{elevationText(trail.data.elevation_gain_m, units)}</dd></div>
                <div><dt><Mountain size={16} aria-hidden /> Published high point</dt><dd>{elevationText(trail.data.high_point_elevation_m ?? null, units)}</dd></div>
                <div><dt>Route type</dt><dd>{route.data ? routeLabels[route.data.properties.route_type] : 'Unavailable'}</dd></div>
                <div><dt>Difficulty</dt><dd>{difficulty?.difficulty ? difficultyLabels[difficulty.difficulty] + (difficulty.difficulty_estimated ? ' (estimated)' : '') : 'Unavailable'}</dd></div>
                <div><dt>Trailhead elevation</dt><dd>{elevationText(trail.data.trailhead_elevation_m ?? null, units)}</dd></div>
              </dl>
              {route.isPending && <Status>Loading route…</Status>}
              {route.data === null && <Status>Route geometry is unavailable. The map shows the known trailhead.</Status>}
              {route.error && <Status kind="error">{errorMessage(route.error)}</Status>}
              <div className="trail-sources">
                <a className="source-link" href={trail.data.source_url}>Trail information <ArrowUpRight size={14} aria-hidden /></a>
                {route.data && <a className="source-link" href={route.data.properties.provenance.source_url}>
                  {route.data.properties.provenance.source} <ArrowUpRight size={14} aria-hidden />
                </a>}
              </div>
            </Card>
            <ConditionsPanel slug={slug} units={units} />
          </div>
          <CatalogMap label={`Map of ${trail.data.name}`} selection={selection} viewport={false} />
        </div>
        <ElevationSection slug={slug} units={units} />
      </>}
    </div>
  )
}
