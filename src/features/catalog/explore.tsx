import { useCallback, useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { ArrowDownUp, ArrowUpRight, ChevronLeft, ChevronRight, MapPin, Mountain, Route, Search, SlidersHorizontal, TrendingUp } from 'lucide-react'
import { Link } from 'react-router'
import { accountQuery, type Units } from '../../api/accounts'
import { catalog, type PeakResult, type TrailResult, type TrailSearch } from '../../api/catalog'
import { errorMessage } from '../../api/client'
import { Button, Status } from '../../components/ui'
import { CatalogMap } from '../map'
import { FiltersDialog, type TrailFilters } from './filters'
import { difficultyLabels, distanceText, elevationText, routeLabels } from './format'
import type { Selection } from './selection'

type ResultMode = 'trails' | 'peaks'
const pageSize = 12

function TrailCard({ trail, units, active, onSelect }: {
  trail: TrailResult; units: Units; active: boolean; onSelect?: () => void
}) {
  const Select = onSelect ? 'button' : 'div'
  return (
    <article className={`result-card ${active ? 'result-card--selected' : ''}`}>
      <Select className="result-select" type={onSelect ? 'button' : undefined} aria-pressed={onSelect ? active : undefined} onClick={onSelect}>
        <div className="result-icon"><MapPin size={19} aria-hidden /></div>
        <div className="result-content">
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
        </div>
      </Select>
      <Link to={`/trails/${trail.slug}`} className="result-detail" aria-label={`View ${trail.name} details`}>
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

function SearchPanel({ selection, select, mode, setMode, mapVisible }: {
  selection: Selection | null; select: (item: Selection) => void; mode: ResultMode; setMode: (mode: ResultMode) => void; mapVisible: boolean
}) {
  const units = useQuery(accountQuery).data?.units ?? 'imperial'

  const [text, setText] = useState('')
  const [q, setQuery] = useState('')
  const [filters, setFilters] = useState<TrailFilters>({})
  const [filterOpen, showFilters] = useState(false)
  const filterButton = useRef<HTMLButtonElement>(null)
  function closeFilters() {
    showFilters(false)
    window.requestAnimationFrame(() => filterButton.current?.focus())
  }
  const [pagination, setPagination] = useState({ mode, offset: 0 })
  const offset = pagination.mode === mode ? pagination.offset : 0
  const setOffset = (value: number) => setPagination({ mode, offset: value })
  const [sort, setSort] = useState<NonNullable<TrailSearch['sort_by']>>('name')
  const [descending, setDescending] = useState(false)

  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(text.trim()), 280)
    return () => clearTimeout(timer)
  }, [text])

  const order = descending ? 'desc' : 'asc'
  const trails = useQuery({ ...catalog.trails({ ...filters, q, offset, limit: pageSize, sort_by: sort, sort_order: order }), enabled: mode === 'trails' })
  const peaks = useQuery({ ...catalog.peaks({ q, offset, limit: pageSize, sort_order: order }), enabled: mode === 'peaks' })
  const result = mode === 'trails' ? trails : peaks
  const total = result.data?.total ?? 0
  const activeCount = Object.values(filters).filter((value) => value != null).length

  function changeMode(next: ResultMode) {
    setMode(next)
    setPagination({ mode: next, offset: 0 })
  }

  return (
    <aside className="explore-panel" aria-label="Search results">
      <div className="explore-controls">
        <div className="search-row">
          <Search className="search-icon" size={19} aria-hidden />
          <input type="search" aria-label="Search by name" className="control search-input"
            maxLength={120} placeholder="Search trails and peaks" value={text}
            onChange={(event) => { setText(event.target.value); setOffset(0) }} />
        </div>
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
            setSort(event.target.value as typeof sort); setOffset(0)
          }}>
            <option value="name">Name</option><option value="distance">Distance</option><option value="elevation_gain">Elevation gain</option>
          </select>}
          <Button tone="plain" aria-label={descending ? 'Sort ascending' : 'Sort descending'} onClick={() => {
            setDescending(!descending); setOffset(0)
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
          <span>{offset + 1}–{Math.min(offset + pageSize, total)} of {total}</span>
          <Button tone="secondary" disabled={offset + pageSize >= total || offset + pageSize > 10_000} aria-label="Next results" onClick={() => setOffset(offset + pageSize)}>
            <ChevronRight size={16} aria-hidden />
          </Button>
        </div>}
      </div>
      {filterOpen && <FiltersDialog value={filters} units={units} onClose={closeFilters}
        onApply={(next) => { setFilters(next); setOffset(0); closeFilters() }} />}
    </aside>
  )
}

export function ExplorePage() {
  const [selection, select] = useState<Selection | null>(null)
  const [mode, setMode] = useState<ResultMode>('trails')
  const [mapVisible, setMapVisible] = useState(true)
  const selectMapFeature = useCallback((item: Selection | null) => {
    select(item)
    if (item) setMode(item.kind === 'trailhead' ? 'trails' : 'peaks')
  }, [])
  return (
    <div className="page explore-page">
      <div className="explore-heading">
        <h1>Explore Washington</h1>
        <Button tone="secondary" aria-pressed={!mapVisible} onClick={() => setMapVisible(!mapVisible)}>List only</Button>
      </div>
      <div className={mapVisible ? 'explore-grid' : 'explore-grid explore-grid--list'}>
        <SearchPanel mapVisible={mapVisible} selection={mapVisible ? selection : null} select={select} mode={mode} setMode={setMode} />
        {mapVisible && <CatalogMap selection={selection} onSelect={selectMapFeature} />}
      </div>
    </div>
  )
}
