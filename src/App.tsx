import { useCallback, useEffect, useRef, useState } from 'react'
import { ControlPanel } from './components/ControlPanel'
import { angleFor, Studio, type TurntableState, type View } from './components/Studio'
import { DEFAULT_LOOK, type Look } from './figure/look'

const STORAGE_KEY = 'mos-look'

function loadLook(): Look {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    return saved ? { ...DEFAULT_LOOK, ...saved } : DEFAULT_LOOK
  } catch {
    return DEFAULT_LOOK
  }
}

export default function App() {
  const [look, setLook] = useState<Look>(loadLook)
  const [lightsOff, setLightsOff] = useState(false)
  const [spinning, setSpinning] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [ready, setReady] = useState(false)
  const turntable = useRef<TurntableState>({ rotation: 0, spinning, target: null })

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(look))
    } catch {
      /* storage unavailable: the look just won't be remembered */
    }
  }, [look])

  useEffect(() => {
    turntable.current.spinning = spinning
  }, [spinning])

  const showView = (view: View) => {
    setSpinning(false)
    turntable.current.target = angleFor(view, turntable.current.rotation)
  }
  const onReady = useCallback(() => setReady(true), [])

  return (
    <>
      <header>
        <h1>Figurine studio</h1>
        <p>One figure, done right before we dress it up. Drag to turn it around.</p>
      </header>
      <div className="layout">
        <section className="stage">
          <div className="viewport">
            {!ready && <p className="loading">Sculpting the figurine…</p>}
            <Studio look={look} lightsOff={lightsOff} turntable={turntable} onReady={onReady} />
          </div>
          <div className="controls">
            {(['front', 'side', 'back'] as View[]).map((v) => (
              <button key={v} onClick={() => showView(v)}>
                {v[0].toUpperCase() + v.slice(1)}
              </button>
            ))}
            <button aria-pressed={spinning} onClick={() => setSpinning((s) => !s)}>
              Spin
            </button>
            <button aria-pressed={lightsOff} onClick={() => setLightsOff((d) => !d)}>
              {lightsOff ? 'Lights on' : 'Lights off'}
            </button>
          </div>
        </section>
        <ControlPanel look={look} onChange={setLook} />
      </div>
    </>
  )
}
