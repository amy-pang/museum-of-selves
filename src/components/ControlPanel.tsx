import { EYE_STYLE_LABELS, EYE_STYLES, SKIN_TONES, type Finish, type Look } from '../figure/look'

interface Props {
  look: Look
  onChange: (look: Look) => void
}

export function ControlPanel({ look, onChange }: Props) {
  const set = (patch: Partial<Look>) => onChange({ ...look, ...patch })
  return (
    <aside className="panel">
      <h2>Base figure</h2>
      <ul>
        <li>Medium-long black hair, parted in the middle with curtain bangs</li>
        <li>Dark brown eyes, no mouth</li>
        <li>One smooth body: arms, hands with a thumb, legs and feet blend into each other</li>
        <li>Plain tee and shorts, to be swapped for each version later</li>
      </ul>

      <fieldset>
        <legend>Eyes</legend>
        <div className="options">
          {EYE_STYLES.map((s) => (
            <button key={s} className="text" aria-pressed={look.eyes === s} onClick={() => set({ eyes: s })}>
              {EYE_STYLE_LABELS[s]}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Finish</legend>
        <div className="options">
          {(['full', 'single'] as Finish[]).map((f) => (
            <button key={f} className="text" aria-pressed={look.finish === f} onClick={() => set({ finish: f })}>
              {f === 'full' ? 'Full colour' : 'One colour'}
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend>Skin tone</legend>
        <div className="options">
          {SKIN_TONES.map((c, i) => (
            <button
              key={c}
              className="swatch"
              style={{ background: c }}
              aria-label={`Skin tone ${i + 1}`}
              aria-pressed={look.skin === i}
              onClick={() => set({ skin: i })}
            />
          ))}
        </div>
      </fieldset>
    </aside>
  )
}
