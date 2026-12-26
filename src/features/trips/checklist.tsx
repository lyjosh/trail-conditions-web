import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useId, type FormEvent } from 'react'
import { errorMessage } from '../../api/client'
import { trips, type Checklist, type ItemCreate, type ItemUpdate, type TripConditions } from '../../api/trips'
import { Button, Card, Field, Status } from '../../components/ui'

const categories = {
  essentials: 'Essentials',
  clothing: 'Clothing',
  footwear: 'Footwear',
  food_water: 'Food and water',
  navigation: 'Navigation',
  emergency: 'Emergency equipment',
  weather: 'Weather-specific equipment',
  personal: 'Personal items',
} satisfies Record<ItemCreate['category'], string>

type Item = Checklist['items'][number]
type Action =
  | { kind: 'add'; input: ItemCreate }
  | { kind: 'edit'; id: string; input: ItemUpdate }
  | { kind: 'remove'; id: string }
  | { kind: 'essentials' }

async function changeChecklist(trip: string, action: Action) {
  switch (action.kind) {
    case 'add': return trips.addItem(trip, action.input)
    case 'edit': return trips.editItem(trip, action.id, action.input)
    case 'remove': return trips.removeItem(trip, action.id)
    case 'essentials': return trips.essentials(trip)
  }
}

function ItemRow({ item, busy, change }: { item: Item; busy: boolean; change: (action: Action) => void }) {
  return <li className="checklist-item">
    <label className="packed-label"><input type="checkbox" checked={item.packed} disabled={busy}
      onChange={(event) => change({ kind: 'edit', id: item.id, input: { packed: event.target.checked } })} />
      <span>{item.label}</span>
    </label>
    <form key={item.quantity} className="quantity-edit" onSubmit={(event) => {
      event.preventDefault()
      const quantity = Number(new FormData(event.currentTarget).get('quantity'))
      if (quantity !== item.quantity) change({ kind: 'edit', id: item.id, input: { quantity } })
    }}>
      <input className="control" name="quantity" type="number" min="1" max="999" required defaultValue={item.quantity}
        aria-label={`Quantity for ${item.label}`} />
      <Button type="submit" tone="secondary" disabled={busy} aria-label={`Save quantity for ${item.label}`}>Save</Button>
    </form>
    <Button tone="plain" disabled={busy} onClick={() => change({ kind: 'remove', id: item.id })}
      aria-label={`Remove ${item.label}`}>Remove</Button>
  </li>
}

export function TripChecklist({ owner, id, advice }: {
  owner: string; id: string; advice?: TripConditions['same_day_advice']
}) {
  const options = trips.checklist(owner, id)
  const list = useQuery(options)
  const client = useQueryClient()
  const label = useId()
  const change = useMutation({
    mutationFn: (action: Action) => changeChecklist(id, action),
    onSuccess: () => client.invalidateQueries({ queryKey: options.queryKey }),
  })
  const items = list.data?.items ?? []
  const suggestions = [
    ...(advice?.clothing ?? []).map((entry) => ({ ...entry, category: 'clothing' as const })),
    ...(advice?.equipment ?? []).map((entry) => ({ ...entry, category: 'weather' as const })),
  ].filter((entry) => !items.some((item) => item.label.toLowerCase() === entry.item.toLowerCase()))

  function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const fields = new FormData(form)
    const name = String(fields.get('label')).trim()
    if (!name) return
    change.mutate({ kind: 'add', input: {
      label: name, category: fields.get('category') as ItemCreate['category'], quantity: Number(fields.get('quantity')),
    } }, { onSuccess: () => form.reset() })
  }

  return <Card className="checklist" aria-labelledby={label}>
    <div className="trip-row">
      <h2 id={label}>Packing checklist</h2>
      {list.data && <p className="muted" role="status">{list.data.packed} of {list.data.total} items packed</p>}
    </div>
    {list.isPending && <Status>Loading equipment…</Status>}
    {list.error && <Status kind="error">{errorMessage(list.error)} <Button tone="plain" onClick={() => void list.refetch()}>Try again</Button></Status>}
    {list.data && <>
      <form className="checklist-add" onSubmit={add}>
        <Field label="Item name"><input className="control" name="label" required maxLength={120} /></Field>
        <Field label="Equipment category"><select className="control" name="category" defaultValue="personal">
          {Object.entries(categories).map(([key, title]) => <option key={key} value={key}>{title}</option>)}
        </select></Field>
        <Field label="Quantity"><input className="control" name="quantity" type="number" min="1" max="999" required defaultValue="1" /></Field>
        <Button type="submit" disabled={change.isPending}>Add item</Button>
      </form>
      <div className="plan-actions">
        <Button tone="secondary" disabled={change.isPending}
          onClick={() => change.mutate({ kind: 'essentials' })}>Add essentials template</Button>
      </div>
      {change.error && <Status kind="error">{errorMessage(change.error)}</Status>}
      {suggestions.length > 0 && <div className="checklist-group">
        <h3>Suggested for today</h3>
        <ul>{suggestions.map((entry) => <li key={`${entry.category}:${entry.item}`} className="trip-row">
          <div><strong>{entry.item}</strong><p className="muted">{entry.reason}</p></div>
          <Button tone="secondary" disabled={change.isPending} onClick={() => change.mutate({ kind: 'add', input: {
            label: entry.item, category: entry.category,
          } })}>Add {entry.item}</Button>
        </li>)}</ul>
      </div>}
      {items.length === 0 && <Status>Add your own equipment or start with the essentials template.</Status>}
      {Object.entries(categories).map(([key, title]) => {
        const group = items.filter((item) => item.category === key)
        return group.length > 0 && <div className="checklist-group" key={key}><h3>{title}</h3>
          <ul>{group.map((item) => <ItemRow key={item.id} item={item} busy={change.isPending} change={change.mutate} />)}</ul>
        </div>
      })}
    </>}
  </Card>
}
