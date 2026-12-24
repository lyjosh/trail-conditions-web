import { Link, Route, Routes } from 'react-router'
import { Layout } from './components/layout'
import { buttonClass } from './components/ui'
import { ExplorePage } from './features/catalog/explore'
import { AccountLink, RequireAccount } from './features/accounts/access'
import { LoginPage, RegisterPage, ResetPasswordPage, SettingsPage, VerifyEmailPage } from './features/accounts/pages'

export function App() {
  return (
    <Routes>
      <Route element={<Layout account={<AccountLink />} />}>
        <Route index element={<ExplorePage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route element={<RequireAccount />}>
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/trips" element={<div className="page"><h1>My Trips</h1><p>Trip planning is not available yet.</p></div>} />
        </Route>
        <Route path="*" element={
          <div className="page"><h1>Page not found</h1><Link className={buttonClass()} to="/">Explore Washington</Link></div>
        } />
      </Route>
    </Routes>
  )
}
