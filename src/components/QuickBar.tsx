import type { QuickButton } from '../settings'
import { spanLabel, WHOLE_CALL } from '../transcript'

export const SPANS = [1, 3, 5, 10, 30, 60, WHOLE_CALL]

/** The look-back picker and one-tap prompts above the text box. */
export function QuickBar({
  minutes,
  onMinutes,
  buttons,
  onPress,
}: {
  minutes: number
  onMinutes: (m: number) => void
  buttons: QuickButton[]
  onPress: (b: QuickButton) => void
}) {
  return (
    <div className="quickbar">
      <select className="span" value={minutes} onChange={(e) => onMinutes(Number(e.target.value))} aria-label="How much of the call answers read">
        {SPANS.map((m) => (
          <option key={m} value={m}>
            {spanLabel(m)}
          </option>
        ))}
      </select>
      {buttons
        .filter((b) => b.label.trim() && b.prompt.trim())
        .map((b) => (
          <button key={b.id} className="quick" onClick={() => onPress(b)}>
            {b.label}
          </button>
        ))}
    </div>
  )
}
