import { useQuery } from '@tanstack/react-query'
import { UserRound } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation } from 'react-router'
import { accountQuery } from '../../api/accounts'
import { errorMessage } from '../../api/client'
import { Button, Status, buttonClass } from '../../components/ui'

export function AccountLink() {
  const { data } = useQuery(accountQuery)
  return data
    ? <Link to="/settings" className={buttonClass('secondary')}><UserRound size={16} aria-hidden /> Account</Link>
    : <Link to="/login" className={buttonClass('secondary')}>Sign in</Link>
}

export function RequireAccount() {
  const location = useLocation()
  const { data, error, isPending, refetch } = useQuery(accountQuery)
  if (isPending) return <div className="page"><Status>Checking your account…</Status></div>
  if (error) return (
    <div className="page">
      <Status kind="error">{errorMessage(error)}</Status>
      <Button tone="secondary" onClick={() => void refetch()}>Retry</Button>
    </div>
  )
  if (!data) return <Navigate replace to="/login" state={{ next: location.pathname + location.search }} />
  return <Outlet />
}

export function postLoginPath(state: unknown) {
  if (!state || typeof state !== 'object' || !('next' in state) || typeof state.next !== 'string') return '/'
  const next = state.next
  if (!next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/'
  const resolved = new URL(next, window.location.origin)
  if (resolved.origin !== window.location.origin || resolved.pathname === '/login') return '/'
  return resolved.pathname + resolved.search
}
