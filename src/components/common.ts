import { useEffect, useState } from 'react'

/** The lettering on the walls, written as a canvas font once a size is added: `40px ${SERIF}`. */
export const SERIF = '"DM Serif Display", Georgia, serif'

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export const clamp = (x: number, lo: number, hi: number) => Math.min(Math.max(x, lo), hi)

/** True once the web font used on the signs has loaded (or failed to). */
export function useFontsReady(): boolean {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true
    const done = () => live && setReady(true)
    document.fonts.load(`40px ${SERIF}`).then(done, done)
    return () => {
      live = false
    }
  }, [])
  return ready
}
