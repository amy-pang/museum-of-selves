import { useCallback, useState } from 'react'
import { Studio } from './components/Studio'
import { DEFAULT_LOOK } from './figure/look'
import { OUTFITS } from './outfits'

// Add ?outfit=name to the address to dress the figure. The names are in outfits/index.ts.
const outfit = OUTFITS[new URLSearchParams(location.search).get('outfit') ?? '']

export default function App() {
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  return (
    <main className="viewport">
      {!ready && <p className="loading">Sculpting the figurine…</p>}
      <Studio look={outfit?.look ?? DEFAULT_LOOK} onReady={onReady}>
        {outfit && <outfit.Pieces />}
      </Studio>
    </main>
  )
}
