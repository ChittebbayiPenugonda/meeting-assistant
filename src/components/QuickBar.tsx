import { SHORTCUTS } from '../buttons'
import { spanLabel, WHOLE_CALL } from '../transcript'

export const SPANS = [1, 3, 5, 10, 30, 60, WHOLE_CALL]

/** The look-back picker and shortcut buttons above the text box. */
export function QuickBar({
  minutes,
  onMinutes,
  onPress,
}: {
  minutes: number
  onMinutes: (m: number) => void
  onPress: (shortcut: string) => void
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
      {SHORTCUTS.map((s) => (
        <button key={s} className="quick" onClick={() => onPress(s)}>
          {s}
        </button>
      ))}
    </div>
  )
}
