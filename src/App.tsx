import { Link, Route, Routes } from 'react-router'

export function App() {
  return (
    <Routes>
      <Route index element={<main><h1>Explore Washington</h1></main>} />
      <Route path="*" element={<main><h1>Page not found</h1><Link to="/">Explore</Link></main>} />
    </Routes>
  )
}
