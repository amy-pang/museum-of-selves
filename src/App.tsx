import { useCallback, useState } from 'react'
import { Studio } from './components/Studio'
import { DEFAULT_LOOK } from './figure/look'

export default function App() {
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  return (
    <main className="viewport">
      {!ready && <p className="loading">Sculpting the figurine…</p>}
      <Studio look={DEFAULT_LOOK} onReady={onReady} />
    </main>
  )
}
