import { Link, Route, Routes } from 'react-router'
import { Layout } from './components/layout'
import { buttonClass } from './components/ui'

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<div className="page"><h1>Explore Washington</h1></div>} />
        <Route path="*" element={
          <div className="page"><h1>Page not found</h1><Link className={buttonClass()} to="/">Explore Washington</Link></div>
        } />
      </Route>
    </Routes>
  )
}
