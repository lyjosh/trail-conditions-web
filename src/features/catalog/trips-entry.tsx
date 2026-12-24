import { useQuery } from '@tanstack/react-query'
import { Backpack } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'
import { catalog } from '../../api/catalog'
import { Card, Status, buttonClass } from '../../components/ui'

export function TripsEntryPage() {
  const [params] = useSearchParams()
  const slug = params.get('trail') ?? ''
  const trail = useQuery(catalog.trail(slug))

  return (
    <div className="page trips-entry">
      <h1>My Trips</h1>
      <Card>
        <Backpack size={25} aria-hidden />
        {slug && trail.isPending && <Status>Loading selected trail…</Status>}
        {trail.data && <h2>{trail.data.name}</h2>}
        {slug && trail.isError && <Status kind="error">The selected trail is unavailable.</Status>}
        <p>Trip planning is not available yet.</p>
        <Link className={buttonClass('secondary')} to={trail.data ? `/trails/${trail.data.slug}` : '/'}>
          {trail.data ? 'Return to trail' : 'Explore trails'}
        </Link>
      </Card>
    </div>
  )
}
