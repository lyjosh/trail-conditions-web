import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query'
import { request, withQuery } from './client'
import type { components } from './schema.generated'

type Schemas = components['schemas']
export type Trip = Schemas['TripRead']
export type TripSummary = Schemas['TripSummary']
export type TripUpdate = Partial<Schemas['TripUpdate']>
export type TripConditions = Schemas['TripConditions']
export type Checklist = Schemas['ChecklistRead']
export type ItemCreate = Pick<Schemas['ItemCreate'], 'label' | 'category'> & Partial<Pick<Schemas['ItemCreate'], 'quantity' | 'packed'>>
export type ItemUpdate = Partial<Schemas['ItemUpdate']>

const pageSize = 40
const path = (id: string) => `/trips/${encodeURIComponent(id)}`
const equipmentPath = (id: string) => `${path(id)}/checklist`

export const trips = {
  list: (owner: string) => infiniteQueryOptions({
    queryKey: ['trips', owner, 'list'],
    initialPageParam: 0,
    queryFn: ({ signal, pageParam }) => request<TripSummary[]>(withQuery('/trips', { limit: pageSize, offset: pageParam }), { signal }),
    getNextPageParam: (last, _pages, offset) => last.length === pageSize ? offset + pageSize : undefined,
  }),
  detail: (owner: string, id: string) => queryOptions({
    queryKey: ['trips', owner, id, 'detail'],
    queryFn: ({ signal }) => request<Trip>(path(id), { signal }),
  }),
  conditions: (owner: string, id: string) => queryOptions({
    queryKey: ['trips', owner, id, 'conditions'],
    queryFn: ({ signal }) => request<TripConditions>(`${path(id)}/conditions`, { signal }),
    retry: false,
    staleTime: 120_000,
  }),
  checklist: (owner: string, id: string) => queryOptions({
    queryKey: ['trips', owner, id, 'checklist'],
    queryFn: ({ signal }) => request<Checklist>(equipmentPath(id), { signal }),
  }),
  create: (body: TripUpdate & { trail_slug: string }) => request<Trip>('/trips', { method: 'POST', body }),
  update: (id: string, body: TripUpdate) => request<Trip>(path(id), { method: 'PATCH', body }),
  remove: (id: string) => request<void>(path(id), { method: 'DELETE' }),
  addItem: (id: string, body: ItemCreate) => request<Checklist['items'][number]>(equipmentPath(id), { method: 'POST', body }),
  editItem: (id: string, item: string, body: ItemUpdate) => request<Checklist['items'][number]>(
    `${equipmentPath(id)}/${encodeURIComponent(item)}`, { method: 'PATCH', body },
  ),
  removeItem: (id: string, item: string) => request<void>(`${equipmentPath(id)}/${encodeURIComponent(item)}`, { method: 'DELETE' }),
  essentials: (id: string) => request<Checklist>(`${equipmentPath(id)}/essentials`, { method: 'POST' }),
}
