import { useMemo, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MapPin } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router'
import { accountQuery, type Account } from '../../api/accounts'
import { errorMessage, isStatus } from '../../api/client'
import { trips, type Trip, type TripUpdate } from '../../api/trips'
import { Button, Card, Dialog, Field, Status, buttonClass } from '../../components/ui'
import { ElevationSection } from '../catalog/elevation'
import { distanceText, elevationText } from '../catalog/format'
import type { Selection } from '../catalog/selection'
import { CatalogMap } from '../map'
import { TripChecklist } from './checklist'
import { TripWeather } from './conditions'

function PlanEditor({ trip, owner }: { trip: Trip; owner: string }) {
  const { id } = trip
  const [day, setDay] = useState(trip.planned_on ?? '')
  const [start, setStart] = useState(trip.start_time?.slice(0, 5) ?? '')
  const [pace, setPace] = useState(String(trip.pace_kmh))
  const [notes, setNotes] = useState(trip.notes)
  const [deleting, setDeleting] = useState(false)
  const client = useQueryClient()
  const navigate = useNavigate()
  const detailKey = trips.detail(owner, id).queryKey
  const listKey = trips.list(owner).queryKey
  const save = useMutation({
    mutationFn: (changes: TripUpdate) => trips.update(id, changes),
    onSuccess: async (updated, changes) => {
      client.setQueryData(detailKey, updated)
      void client.invalidateQueries({ queryKey: listKey })
      if ('planned_on' in changes) {
        const queryKey = trips.conditions(owner, id).queryKey
        await client.cancelQueries({ queryKey })
        void client.invalidateQueries({ queryKey })
      }
    },
  })
  const remove = useMutation({
    mutationFn: () => trips.remove(id),
    onSuccess: () => {
      void navigate('/trips', { replace: true })
      client.removeQueries({ queryKey: detailKey })
      void client.invalidateQueries({ queryKey: listKey })
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate({ planned_on: day || null, start_time: day && start ? start : null, pace_kmh: Number(pace), notes })
  }
  const busy = save.isPending || remove.isPending

  return <Card className="plan-editor" aria-label="Trip details">
    <div className="trip-row"><h2>Trip details</h2>{trip.completed_at && <p className="muted">Completed</p>}</div>
    <form className="plan-form" onSubmit={submit}>
      <div className="plan-fields">
        <Field label="Planned date"><input className="control" type="date" min="1900-01-01" max="2100-12-31" value={day} onChange={(event) => {
          setDay(event.target.value)
          if (!event.target.value) setStart('')
        }} /></Field>
        <Field label="Start time" hint="Pacific time"><input className="control" type="time" value={start} disabled={!day}
          onChange={(event) => setStart(event.target.value)} /></Field>
        <Field label="Hiking pace (km/h)"><input className="control" type="number" min="1" max="8" step="any" required value={pace}
          onChange={(event) => setPace(event.target.value)} /></Field>
      </div>
      <Field label="Personal notes"><textarea className="control" rows={4} maxLength={5000} value={notes}
        onChange={(event) => setNotes(event.target.value)} /></Field>
      <div className="plan-actions">
        <Button type="submit" disabled={busy}>{save.isPending && 'planned_on' in save.variables ? 'Saving…' : 'Save changes'}</Button>
        <Button tone="secondary" disabled={busy} onClick={() => save.mutate({ completed: !trip.completed_at })}>
          {trip.completed_at ? 'Reopen trip' : 'Mark complete'}
        </Button>
        <Button tone="plain" disabled={busy} onClick={() => { remove.reset(); setDeleting(true) }}>Delete trip</Button>
      </div>
      {save.isSuccess && <Status>Changes saved.</Status>}
      {save.error && <Status kind="error">{errorMessage(save.error)}</Status>}
    </form>
    <Dialog title="Delete this trip?" open={deleting} onClose={() => { if (!remove.isPending) setDeleting(false) }}>
      <p>The saved plan and its packing checklist will be deleted.</p>
      {remove.error && <Status kind="error">{errorMessage(remove.error)}</Status>}
      <div className="plan-actions">
        <Button tone="secondary" disabled={remove.isPending} onClick={() => setDeleting(false)}>Cancel</Button>
        <Button disabled={remove.isPending} onClick={() => remove.mutate()}>
          {remove.isPending ? 'Deleting…' : 'Delete trip'}
        </Button>
      </div>
    </Dialog>
  </Card>
}

function Planner({ account, id }: { account: Account; id: string }) {
  const detail = useQuery(trips.detail(account.id, id))
  const conditions = useQuery({ ...trips.conditions(account.id, id), enabled: Boolean(detail.data) })
  const snapshot = conditions.data?.plan.planned_on === detail.data?.planned_on ? conditions.data : undefined
  const trail = detail.data?.trail
  const selection = useMemo<Selection | null>(() => trail ? {
    kind: 'trailhead', slug: trail.slug, name: trail.name, coordinates: [trail.longitude, trail.latitude],
  } : null, [trail])

  return <div className="page trip-page">
    <Link className="back-link" to="/trips"><ArrowLeft size={17} aria-hidden /> My Trips</Link>
    {detail.isPending && <Status>Loading trip…</Status>}
    {detail.error && <div className="detail-notice">
      <h1>{isStatus(detail.error, 404) ? 'Trip not found' : 'Trip unavailable'}</h1>
      <Status kind="error">{errorMessage(detail.error)}</Status>
      {!isStatus(detail.error, 404) && <Button tone="secondary" onClick={() => void detail.refetch()}>Try again</Button>}
    </div>}
    {detail.data && trail && <>
      <div className="trail-heading">
        <div><p className="trail-region"><MapPin size={17} aria-hidden /> {trail.region}</p><h1>{trail.name}</h1>
          <p className="muted">{distanceText(trail.distance_km, account.units)} · {elevationText(trail.elevation_gain_m, account.units)} gain</p>
        </div>
        <Link className={buttonClass('secondary')} to={`/trails/${trail.slug}`}>Trail information</Link>
      </div>
      <div className="trail-grid">
        <PlanEditor trip={detail.data} owner={account.id} />
        <CatalogMap label={`Trip map of ${trail.name}`} selection={selection} viewport={false} />
      </div>
      <ElevationSection slug={trail.slug} units={account.units} />
      {conditions.isFetching && <Status>{snapshot ? 'Updating conditions…' : 'Loading conditions…'}</Status>}
      {conditions.error && <Status kind="error">
        Trip conditions could not be refreshed. {errorMessage(conditions.error)}
        <Button tone="plain" onClick={() => void conditions.refetch()}>Try again</Button>
      </Status>}
      {snapshot && <TripWeather data={snapshot} units={account.units} />}
      <TripChecklist id={id} owner={account.id} advice={snapshot?.same_day_advice} />
    </>}
  </div>
}

export function TripPlanner() {
  const { id } = useParams()
  const { data } = useQuery(accountQuery)
  return data && id ? <Planner key={`${data.id}:${id}`} account={data} id={id} /> : null
}
