import { Suspense, useState, type ReactNode } from 'react'
import { Compass, Moon, Mountain, Sun } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router'
import { Button, Status, buttonClass } from './ui'

type Theme = 'light' | 'dark'

function currentTheme(): Theme {
  const theme = localStorage.getItem('trailmark-theme')
  if (theme === 'light' || theme === 'dark') return theme
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function Layout({ account }: { account?: ReactNode }) {
  const [theme, setTheme] = useState(currentTheme)
  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light'
    localStorage.setItem('trailmark-theme', next)
    setTheme(next)
  }

  return (
    <div className="app" data-theme={theme}>
      <a className="skip-link" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="header-inner">
          <Link to="/" className="brand" aria-label="Trailmark home">
            <span className="brand-icon"><Mountain size={23} strokeWidth={1.8} aria-hidden /></span>
            Trailmark
          </Link>
          <nav aria-label="Main navigation" className="site-nav">
            <NavLink to="/" end><Compass size={16} aria-hidden /> Explore</NavLink>
            <NavLink to="/trips">My Trips</NavLink>
          </nav>
          <div className="header-actions">
            <Button
              tone="plain" className="theme-toggle" onClick={toggleTheme}
              aria-label={theme === 'dark' ? 'Use light theme' : 'Use dark theme'}
            >
              {theme === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
            </Button>
            {account ?? <Link to="/login" className={buttonClass('secondary')}>Sign in</Link>}
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        <Suspense fallback={<div className="page"><Status>Loading page…</Status></div>}><Outlet /></Suspense>
      </main>
    </div>
  )
}
