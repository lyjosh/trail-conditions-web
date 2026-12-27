import { lazy } from 'react'
import { Link, Route, Routes } from 'react-router'
import { Layout } from './components/layout'
import { buttonClass } from './components/ui'
import { ExplorePage } from './features/catalog/explore'
import { AccountLink, RequireAccount } from './features/accounts/access'

const TrailDetailPage = lazy(() => import('./features/catalog/trail-detail').then((module) => ({ default: module.TrailDetailPage })))
const TripsDashboard = lazy(() => import('./features/trips/dashboard').then((module) => ({ default: module.TripsDashboard })))
const TripPlanner = lazy(() => import('./features/trips/planner').then((module) => ({ default: module.TripPlanner })))
const LoginPage = lazy(() => import('./features/accounts/pages').then((module) => ({ default: module.LoginPage })))
const RegisterPage = lazy(() => import('./features/accounts/pages').then((module) => ({ default: module.RegisterPage })))
const ResetPasswordPage = lazy(() => import('./features/accounts/pages').then((module) => ({ default: module.ResetPasswordPage })))
const SettingsPage = lazy(() => import('./features/accounts/pages').then((module) => ({ default: module.SettingsPage })))
const VerifyEmailPage = lazy(() => import('./features/accounts/pages').then((module) => ({ default: module.VerifyEmailPage })))

export function App() {
  return (
    <Routes>
      <Route element={<Layout account={<AccountLink />} />}>
        <Route index element={<ExplorePage />} />
        <Route path="/trails/:slug" element={<TrailDetailPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route element={<RequireAccount />}>
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/trips" element={<TripsDashboard />} />
          <Route path="/trips/:id" element={<TripPlanner />} />
        </Route>
        <Route path="*" element={
          <div className="page"><h1>Page not found</h1><Link className={buttonClass()} to="/">Explore Washington</Link></div>
        } />
      </Route>
    </Routes>
  )
}
