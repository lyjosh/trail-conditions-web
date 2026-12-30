import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownUp, ArrowUpRight, ChevronLeft, ChevronRight, MapPin, Mountain, Route, Search, SlidersHorizontal, TrendingUp } from 'lucide-react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { accountQuery, type Units } from '../../api/accounts'
import { catalog, type PeakResult, type TrailResult } from '../../api/catalog'
import { errorMessage } from '../../api/client'
import { Button, Status } from '../../components/ui'
import { CatalogMap } from '../map'
import { FiltersDialog } from './filters'
import { areaKeys, filterKeys, nearbyArea, pageSize, readArea, readFilters, readSort,
  type MapFilters, type ResultMode, type SearchArea } from './explore-search'
import { difficultyLabels, distanceText, elevationText, routeLabels } from './format'
import type { Selection } from './selection'

type SearchUpdate = (values: Record<string, string | number | null | undefined>, replace?: boolean) => void

function TrailCard({ trail, units, active, onSelect }: {
  trail: TrailResult; units: Units; active: boolean; onSelect?: () => void
}) {
  const Select = onSelect ? 'button' : 'div'
  const location = useLocation()
  return (
    <article className={`result-card ${active ? 'result-card--selected' : ''}`}>
      <Select className="result-select" type={onSelect ? 'button' : undefined} aria-pressed={onSelect ? active : undefined} onClick={onSelect}>
        <span className="result-icon"><MapPin size={19} aria-hidden /></span>
        <span className="result-content">
          <span className="result-region">{trail.region}</span>
          <strong>{trail.name}</strong>
          <span className="result-stats">
            <span><Route size={14} aria-hidden />{distanceText(trail.distance_km, units)}</span>
            <span><TrendingUp size={14} aria-hidden />{elevationText(trail.elevation_gain_m, units)} gain</span>
          </span>
          {(trail.route_type || trail.difficulty) && <span className="result-type">
            {trail.route_type && routeLabels[trail.route_type]}{trail.route_type && trail.difficulty && ' · '}
            {trail.difficulty && difficultyLabels[trail.difficulty]}{trail.difficulty_estimated && ' (estimated)'}
          </span>}
        </span>
      </Select>
      <Link to={`/trails/${trail.slug}`} state={{ exploreSearch: location.search }} className="result-detail" aria-label={`View ${trail.name} details`}>
        <ArrowUpRight size={19} aria-hidden />
      </Link>
    </article>
  )
}

function PeakCard({ peak, units, active, onSelect }: {
  peak: PeakResult; units: Units; active: boolean; onSelect?: () => void
}) {
  const Select = onSelect ? 'button' : 'div'
  return (
    <article className={`result-card ${active ? 'result-card--selected' : ''}`}>
      <Select className="result-select peak-result" type={onSelect ? 'button' : undefined} aria-pressed={onSelect ? active : undefined} onClick={onSelect}>
        <span className="result-icon"><Mountain size={19} aria-hidden /></span>
        <span className="result-content">
          <span className="result-region">{peak.kind === 'viewpoint' ? 'Viewpoint' : 'Summit'}</span>
          <strong>{peak.name}</strong>
          <span className="result-stats">{peak.elevation_m === null ? peak.provenance.source : elevationText(peak.elevation_m, units)}</span>
        </span>
      </Select>
      {!onSelect && <a className="result-source source-link" href={peak.provenance.source_url}>{peak.provenance.source}</a>}
    </article>
  )
}

function SearchPanel({ selection, select, mapVisible, params, update, criteria, area }: {
  selection: Selection | null; select: (item: Selection) => void; mapVisible: boolean
  params: URLSearchParams; update: SearchUpdate; criteria: MapFilters; area?: SearchArea
}) {
  const units = useQuery(accountQuery).data?.units ?? 'imperial'

  const { q, mode, ...filters } = criteria
  const searchText = params.get('q')?.slice(0, 120) ?? ''
  const [filterOpen, showFilters] = useState(false)
  const filterButton = useRef<HTMLButtonElement>(null)
  function closeFilters() {
    showFilters(false)
    window.requestAnimationFrame(() => filterButton.current?.focus())
  }
  const page = Number(params.get('page'))
  const offset = Number.isInteger(page) && page > 1 && (page - 1) * pageSize <= 10_000 ? (page - 1) * pageSize : 0
  const setOffset = (value: number) => update({ page: value ? value / pageSize + 1 : null })
  const sort = readSort(params)
  const descending = params.get('order') === 'desc'

  const order = descending ? 'desc' : 'asc'
  const trails = useQuery({ ...catalog.trails({ ...filters, ...area, q, offset, limit: pageSize, sort_by: sort, sort_order: order }), enabled: mode === 'trails' })
  const peaks = useQuery({ ...catalog.peaks({ ...area, q, offset, limit: pageSize, sort_order: order }), enabled: mode === 'peaks' })
  const result = mode === 'trails' ? trails : peaks
  const total = result.data?.total ?? 0
  const activeCount = Object.values(filters).filter((value) => value != null).length

  const changeMode = (next: ResultMode) => update({ mode: next === 'peaks' ? next : null, page: null })

  return (
    <aside className="explore-panel" aria-label="Search results">
      <div className="explore-controls">
        <div className="search-row">
          <Search className="search-icon" size={19} aria-hidden />
          <input type="search" aria-label="Search by name" className="control search-input"
            maxLength={120} placeholder="Search trails and peaks" value={searchText}
            onChange={(event) => update({ q: event.target.value || null, page: null }, true)} />
        </div>
        {area && <Button tone="plain" onClick={() => update(Object.fromEntries([...areaKeys, 'page'].map((key) => [key, null])))}>Clear search area</Button>}
        <div className="explore-mode">
          <div className="segments" role="group" aria-label="Result type">
            <button type="button" aria-pressed={mode === 'trails'} onClick={() => changeMode('trails')}>Trails</button>
            <button type="button" aria-pressed={mode === 'peaks'} onClick={() => changeMode('peaks')}>Peaks</button>
          </div>
          {mode === 'trails' && <Button ref={filterButton} tone="secondary" onClick={() => showFilters(true)}>
            <SlidersHorizontal size={16} aria-hidden /> Filters{activeCount ? ` (${activeCount})` : ''}
          </Button>}
        </div>
      </div>
      <div className="result-bar">
        <span aria-live="polite">{result.isSuccess ? `${total} ${total === 1 ? mode.slice(0, -1) : mode}` : mode === 'trails' ? 'Trails' : 'Peaks'}</span>
        <div className="sort-row">
          {mode === 'trails' && <select aria-label="Sort trails" value={sort} onChange={(event) => {
            update({ sort: event.target.value === 'name' ? null : event.target.value, page: null })
          }}>
            <option value="name">Name</option><option value="distance">Distance</option><option value="elevation_gain">Elevation gain</option>
          </select>}
          <Button tone="plain" aria-label={descending ? 'Sort ascending' : 'Sort descending'} onClick={() => {
            update({ order: descending ? null : 'desc', page: null })
          }}><ArrowDownUp size={16} aria-hidden /></Button>
        </div>
      </div>
      <div className="results">
        {result.isPending && <Status>Loading {mode}…</Status>}
        {result.error && <><Status kind="error">{errorMessage(result.error)}</Status>
          <Button tone="secondary" onClick={() => void result.refetch()}>Try again</Button></>}
        {result.isSuccess && !result.data.items.length && <Status>No {mode} match this search.</Status>}
        {mode === 'trails' ? trails.data?.items.map((trail) => (
          <TrailCard key={trail.slug} trail={trail} units={units}
            active={selection?.kind === 'trailhead' && selection.slug === trail.slug}
            onSelect={mapVisible ? () => select({ kind: 'trailhead', slug: trail.slug, name: trail.name, hasRoute: trail.has_route,
              coordinates: [trail.longitude, trail.latitude] }) : undefined} />
        )) : peaks.data?.items.map((peak) => (
          <PeakCard key={peak.slug} peak={peak} units={units}
            active={selection?.kind === peak.kind && selection.slug === peak.slug}
            onSelect={mapVisible ? () => select({ kind: peak.kind, slug: peak.slug, name: peak.name,
              coordinates: [peak.longitude, peak.latitude], source: peak.provenance.source, sourceUrl: peak.provenance.source_url }) : undefined} />
        ))}
        {(total > pageSize || offset > 0) && <div className="paging">
          <Button tone="secondary" disabled={offset === 0} aria-label="Previous results" onClick={() => setOffset(offset - pageSize)}>
            <ChevronLeft size={16} aria-hidden />
          </Button>
          <span>{offset < total ? `${offset + 1}–${Math.min(offset + pageSize, total)} of ${total}` : 'No results on this page'}</span>
          <Button tone="secondary" disabled={offset + pageSize >= total || offset + pageSize > 10_000} aria-label="Next results" onClick={() => setOffset(offset + pageSize)}>
            <ChevronRight size={16} aria-hidden />
          </Button>
        </div>}
      </div>
      {filterOpen && <FiltersDialog value={filters} units={units} onClose={closeFilters}
        onApply={(next) => {
          update({ ...Object.fromEntries(filterKeys.map((key) => [key, next[key]])), page: null })
          closeFilters()
        }} />}
    </aside>
  )
}

export function ExplorePage() {
  const [params, setParams] = useSearchParams()
  const [selection, select] = useState<Selection | null>(null)
  const [locationStatus, setLocationStatus] = useState('')
  const [locating, setLocating] = useState(false)
  const query = params.get('q')?.slice(0, 120).trim() ?? ''
  const [q, setQuery] = useState(query)
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(query), 280)
    return () => clearTimeout(timer)
  }, [query])
  const mapVisible = params.get('view') !== 'list'
  const criteria: MapFilters = { ...readFilters(params), q, mode: params.get('mode') === 'peaks' ? 'peaks' : 'trails' }
  const area = readArea(params)
  const update = useCallback<SearchUpdate>((values, replace = false) => {
    setParams((current) => {
      const next = new URLSearchParams(current)
      for (const [key, value] of Object.entries(values)) {
        if (value == null) next.delete(key)
        else next.set(key, String(value))
      }
      return next
    }, { replace, preventScrollReset: true })
  }, [setParams])
  const criteriaKey = JSON.stringify([criteria, area])
  const [selectionKey, setSelectionKey] = useState('')
  const selectMapFeature = useCallback((item: Selection | null) => {
    select(item)
    setSelectionKey(criteriaKey)
  }, [criteriaKey])
  const setArea = (next: SearchArea) => { update({ ...next, page: null }); select(null) }
  const activeSelection = selectionKey === criteriaKey ? selection : null
  const latestUpdate = useRef(update)
  useEffect(() => { latestUpdate.current = update }, [update])

  function locate() {
    if (!navigator.geolocation) {
      setLocationStatus('Location is unavailable in this browser.')
      return
    }
    setLocationStatus('')
    setLocating(true)
    navigator.geolocation.getCurrentPosition(({ coords }) => {
      setLocating(false)
      latestUpdate.current({ ...nearbyArea(coords.longitude, coords.latitude), page: null })
      select(null)
    }, () => {
      setLocating(false)
      setLocationStatus('Could not get your location. Check your browser permissions or search the map.')
    }, { timeout: 10_000 })
  }
  return (
    <div className="page explore-page">
      <div className="explore-heading">
        <h1>Explore Washington</h1>
        <div className="explore-actions">
          <Button tone="secondary" disabled={locating} onClick={locate}>{locating ? 'Finding location…' : 'Near me'}</Button>
          <Button tone="secondary" aria-pressed={!mapVisible} onClick={() => update({ view: mapVisible ? 'list' : null })}>List only</Button>
        </div>
      </div>
      {locationStatus && <Status>{locationStatus}</Status>}
      <div className={mapVisible ? 'explore-grid' : 'explore-grid explore-grid--list'}>
        <SearchPanel mapVisible={mapVisible} selection={mapVisible ? activeSelection : null} select={selectMapFeature}
          params={params} update={update} criteria={criteria} area={area} />
        {mapVisible && <CatalogMap selection={activeSelection} onSelect={selectMapFeature} filters={criteria} area={area} onSearchArea={setArea} />}
      </div>
    </div>
  )
}
