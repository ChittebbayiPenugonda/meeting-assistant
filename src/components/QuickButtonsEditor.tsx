import { DEFAULT_BUTTONS, type QuickButton } from '../buttons'
import { spanLabel } from '../transcript'
import { SPANS } from './QuickBar'

const uid = () => Math.random().toString(36).slice(2, 10)

export function QuickButtonsEditor({ buttons, onChange }: { buttons: QuickButton[]; onChange: (b: QuickButton[]) => void }) {
  const set = (id: string, p: Partial<QuickButton>) => onChange(buttons.map((b) => (b.id === id ? { ...b, ...p } : b)))
  const move = (i: number, by: number) => {
    const next = [...buttons]
    const [b] = next.splice(i, 1)
    next.splice(i + by, 0, b)
    onChange(next)
  }
  return (
    <>
      <small className="hint-top">A tap puts the prompt in the text box, so you can add to it or attach a screenshot before you send.</small>
      {buttons.map((b, i) => (
        <div className="qb" key={b.id}>
          <div className="qb-row">
            <input type="text" aria-label="Button name" placeholder="Button name" value={b.label} onChange={(e) => set(b.id, { label: e.target.value })} />
            <button onClick={() => move(i, -1)} disabled={i === 0} aria-label={`Move ${b.label} earlier`}>↑</button>
            <button onClick={() => move(i, 1)} disabled={i === buttons.length - 1} aria-label={`Move ${b.label} later`}>↓</button>
            <button onClick={() => onChange(buttons.filter((x) => x.id !== b.id))} aria-label={`Delete ${b.label}`}>✕</button>
          </div>
          <textarea rows={2} aria-label="Prompt" placeholder="What should it ask?" value={b.prompt} onChange={(e) => set(b.id, { prompt: e.target.value })} />
          <select
            aria-label="How far back it reads"
            value={b.minutes ?? ''}
            onChange={(e) => set(b.id, { minutes: e.target.value === '' ? undefined : Number(e.target.value) })}
          >
            <option value="">Reads: same as the main screen</option>
            {SPANS.map((m) => (
              <option key={m} value={m}>
                Reads: {spanLabel(m).toLowerCase()}
              </option>
            ))}
          </select>
        </div>
      ))}
      <div className="qb-actions">
        <button onClick={() => onChange([...buttons, { id: uid(), label: '', prompt: '' }])}>+ Add button</button>
        <button
          onClick={() => {
            if (confirm('Replace your quick buttons with the starter set?')) onChange(DEFAULT_BUTTONS)
          }}
        >
          Reset
        </button>
      </div>
    </>
  )
}
