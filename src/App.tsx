import { useCallback, useState } from 'react'
import { Studio } from './components/Studio'
import { DEFAULT_LOOK } from './figure/look'
import { MICHIGAN_GRADUATE_LOOK, MichiganGraduate } from './outfits/MichiganGraduate'

// Add ?outfit=michigan-graduate to the address to see the sample outfit.
const graduate = new URLSearchParams(location.search).get('outfit') === 'michigan-graduate'

export default function App() {
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])

  return (
    <main className="viewport">
      {!ready && <p className="loading">Sculpting the figurine…</p>}
      <Studio look={graduate ? MICHIGAN_GRADUATE_LOOK : DEFAULT_LOOK} onReady={onReady}>
        {graduate && <MichiganGraduate />}
      </Studio>
    </main>
  )
}
