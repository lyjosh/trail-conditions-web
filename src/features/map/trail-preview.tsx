import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { useQuery } from '@tanstack/react-query'
import { Popup, type Map as LibreMap } from 'maplibre-gl'
import { accountQuery } from '../../api/accounts'
import { catalog } from '../../api/catalog'
import { difficultyLabels, distanceText } from '../catalog/format'

export type HoveredTrail = { slug: string; name: string; coordinates: [number, number] }

export function TrailPreview({ map, trail, onEnter, onLeave }:
  { map: LibreMap; trail: HoveredTrail; onEnter: () => void; onLeave: () => void }) {
  const [container] = useState(() => document.createElement('div'))
  const units = useQuery(accountQuery).data?.units ?? 'imperial'
  const details = useQuery(catalog.trails({ q: trail.name, limit: 100 }))
  const hike = details.data?.items.find((item) => item.slug === trail.slug)

  useEffect(() => {
    const popup = new Popup({ closeButton: false, closeOnClick: false, offset: 15, maxWidth: '250px',
      className: 'trail-preview-popup' })
      .setLngLat(trail.coordinates).setDOMContent(container).addTo(map)
    return () => { popup.remove() }
  }, [map, trail, container])

  return createPortal(
    <div className="trail-preview" role="tooltip" aria-label="Hike preview" onPointerEnter={onEnter} onPointerLeave={onLeave}>
      <strong>{trail.name}</strong>
      {hike ? <p>{distanceText(hike.distance_km, units)} · {hike.difficulty
        ? difficultyLabels[hike.difficulty] + (hike.difficulty_estimated ? ' (estimated)' : '') : 'Difficulty unavailable'}</p>
        : <p>{details.isError || details.isSuccess ? 'Hike details unavailable' : 'Loading hike details…'}</p>}
    </div>, container,
  )
}
