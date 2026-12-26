import { Link, Route, Routes } from 'react-router'
import { Layout } from './components/layout'
import { buttonClass } from './components/ui'
import { ExplorePage } from './features/catalog/explore'
import { TrailDetailPage } from './features/catalog/trail-detail'
import { TripsDashboard } from './features/trips/dashboard'
import { TripPlanner } from './features/trips/planner'
import { AccountLink, RequireAccount } from './features/accounts/access'
import { LoginPage, RegisterPage, ResetPasswordPage, SettingsPage, VerifyEmailPage } from './features/accounts/pages'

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
