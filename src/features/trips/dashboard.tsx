import { useId, useState } from 'react'
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, CalendarDays, List, Plus } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { accountQuery, type Account } from '../../api/accounts'
import { catalog } from '../../api/catalog'
import { errorMessage } from '../../api/client'
import { trips, type TripSummary } from '../../api/trips'
import { Button, Card, Status, buttonClass } from '../../components/ui'
import { distanceText, elevationText } from '../catalog/format'
import { dateLabel, todayPacific } from './dates'

const sections = { upcoming: 'Upcoming', undated: 'Undated plans', past: 'Past plans', completed: 'Completed' } as const

function Calendar({ items }: { items: TripSummary[] }) {
  const heading = useId()
  const [month, setMonth] = useState(() => todayPacific().slice(0, 7))
  const [year, index] = month.split('-').map(Number)
  const first = new Date(Date.UTC(year, index - 1, 1))
  const days = new Date(Date.UTC(year, index, 0)).getUTCDate()
  const offset = first.getUTCDay()
  function shift(delta: number) {
    setMonth(new Date(Date.UTC(year, index - 1 + delta, 1)).toISOString().slice(0, 7))
  }
  return <Card className="trip-calendar">
    <div className="trip-row"><Button tone="secondary" onClick={() => shift(-1)}>Previous month</Button>
      <h2 id={heading} aria-live="polite">{new Intl.DateTimeFormat('en', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(first)}</h2>
      <Button tone="secondary" onClick={() => shift(1)}>Next month</Button></div>
    <table aria-labelledby={`${heading}-calendar ${heading}`}>
      <caption id={`${heading}-calendar`} className="sr-only">Trip calendar</caption>
      <thead><tr>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((name) => <th scope="col" key={name}>{name}</th>)}</tr></thead>
      <tbody>{Array.from({ length: Math.ceil((days + offset) / 7) }, (_, row) =>
        <tr key={row}>{Array.from({ length: 7 }, (_, col) => {
          const day = row * 7 + col - offset + 1
          const date = day >= 1 && day <= days ? `${month}-${String(day).padStart(2, '0')}` : null
          return <td key={col}>{date && <><time dateTime={date}>{day}</time>{items.filter((trip) => trip.planned_on === date).map((trip) =>
            <Link key={trip.id} to={`/trips/${trip.id}`}>{trip.trail.name}<span className="sr-only">, {dateLabel(date)}</span></Link>)}</>}</td>
        })}</tr>,
      )}</tbody>
    </table>
  </Card>
}

function TripCard({ trip, account }: { trip: TripSummary; account: Account }) {
  return <Link to={`/trips/${trip.id}`} className="card trip-card">
    <div>
      <p className="muted">{trip.planned_on ? dateLabel(trip.planned_on) : 'Date to be decided'}</p>
      <h3>{trip.trail.name}</h3>
      <p className="muted">{distanceText(trip.trail.distance_km, account.units)} · {elevationText(trip.trail.elevation_gain_m, account.units)} gain</p>
    </div>
    <ArrowUpRight size={19} aria-hidden />
  </Link>
}

function Dashboard({ account }: { account: Account }) {
  const [params, setParams] = useSearchParams()
  const slug = params.get('trail') ?? ''
  const selected = useQuery(catalog.trail(slug))
  const saved = useInfiniteQuery(trips.list(account.id))
  const client = useQueryClient()
  const [calendar, setCalendar] = useState(false)
  const create = useMutation({
    mutationFn: trips.create,
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: trips.list(account.id).queryKey })
      setParams({}, { replace: true })
    },
  })
  const items = saved.data?.pages.flat() ?? []
  return <div className="page dashboard">
    <div className="trip-row"><h1>My Trips</h1><Link className={buttonClass('secondary')} to="/">Explore trails</Link></div>
    {slug && <Card className="trip-add">
      {selected.isPending && <Status>Loading selected trail…</Status>}
      {selected.error && <Status kind="error">{errorMessage(selected.error)}</Status>}
      {selected.data && <div className="trip-row"><div><p className="muted">Selected trail</p><h2>{selected.data.name}</h2></div>
        <Button disabled={create.isPending} onClick={() => create.mutate({ trail_slug: slug })}><Plus size={17} aria-hidden /> Save trip</Button></div>}
      {create.error && <Status kind="error">{errorMessage(create.error)}</Status>}
    </Card>}
    {create.data && !slug && <Status>Trip saved. <Link className="source-link" to={`/trips/${create.data.id}`}>Open planner</Link></Status>}
    <div className="segments trip-view" role="group" aria-label="Trip view">
      <button aria-pressed={!calendar} onClick={() => setCalendar(false)}><List size={16} aria-hidden /> List</button>
      <button aria-pressed={calendar} onClick={() => setCalendar(true)}><CalendarDays size={16} aria-hidden /> Calendar</button>
    </div>
    {saved.isPending && <Status>Loading trips…</Status>}
    {saved.error && <Status kind="error">{errorMessage(saved.error)} <Button tone="plain" onClick={() => void saved.refetch()}>Try again</Button></Status>}
    {saved.isSuccess && items.length === 0 && <Status>Choose a trail to start your first trip.</Status>}
    {calendar ? <Calendar items={items} /> : Object.entries(sections).map(([status, title]) => {
      const group = items.filter((item) => item.status === status)
      return group.length > 0 && <section key={status} className="trip-group"><h2>{title}</h2>
        <div className="trip-cards">{group.map((trip) => <TripCard key={trip.id} trip={trip} account={account} />)}</div>
      </section>
    })}
    {saved.hasNextPage && <Button tone="secondary" disabled={saved.isFetchingNextPage} onClick={() => void saved.fetchNextPage()}>Load more trips</Button>}
  </div>
}

export function TripsDashboard() {
  const { data } = useQuery(accountQuery)
  return data ? <Dashboard key={data.id} account={data} /> : null
}
