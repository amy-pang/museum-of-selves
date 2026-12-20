import { useCallback, useEffect, useState } from 'react'
import { Hallway } from './components/Hallway'
import { Lobby } from './components/Lobby'
import { Studio } from './components/Studio'
import { DEFAULT_LOOK } from './figure/look'
import { OUTFITS } from './outfits'
import { EVERYONE, SECTIONS } from './sections'

// What the address shows:
//   /                  the hallway, with a door for each section of the resume
//   /?section=name     the exhibit behind one door (names are in sections.ts; "all" shows everyone)
//   /?outfit=name      one figure up close (names are in outfits/index.ts; "base" is the plain figure)
export default function App() {
  const [search, setSearch] = useState(location.search)

  // Moving between rooms changes the address, so the browser's back button works too.
  useEffect(() => {
    const onPop = () => setSearch(location.search)
    addEventListener('popstate', onPop)
    return () => removeEventListener('popstate', onPop)
  }, [])
  const go = useCallback((to: string) => {
    history.pushState(null, '', to || location.pathname)
    setSearch(to)
  }, [])
  const leave = useCallback(() => go(''), [go])

  const params = new URLSearchParams(search)
  const outfit = params.get('outfit')
  if (outfit !== null) return <StudioPage name={outfit} />
  const section = [...SECTIONS, EVERYONE].find((entry) => entry.name === params.get('section'))
  if (section) return <Lobby key={section.name} section={section} onLeave={leave} />
  return <Hallway onEnter={(entry) => go(`?section=${entry.name}`)} />
}

function StudioPage({ name }: { name: string }) {
  const [ready, setReady] = useState(false)
  const onReady = useCallback(() => setReady(true), [])
  const outfit = OUTFITS.find((entry) => entry.name === name)

  return (
    <main className="viewport">
      {!ready && <p className="loading">Sculpting the figurine…</p>}
      <Studio look={outfit?.look ?? DEFAULT_LOOK} onReady={onReady}>
        {outfit && <outfit.Pieces />}
      </Studio>
    </main>
  )
}
