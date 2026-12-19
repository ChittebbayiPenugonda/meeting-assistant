import { useLayoutEffect, useRef } from 'react'
import { group, speakerLabel, type Seg } from '../transcript'

export function TranscriptView({
  finals,
  interim,
  me,
  expanded,
  onToggle,
  onPickMe,
  status,
  placeholder,
  hint,
}: {
  finals: Seg[]
  interim: Seg
  me: string[]
  expanded: boolean
  onToggle: () => void
  onPickMe: (spk: string) => void
  status: string | false
  placeholder: string
  hint?: React.ReactNode
}) {
  const groups = group(finals)
  const shown = expanded ? groups : groups.slice(-4)
  const empty = !groups.length && !interim.text

  // Keep the newest words in view. When expanded, scrolling up to read stops
  // the following until you scroll back down.
  const lines = useRef<HTMLDivElement>(null)
  const following = useRef(true)
  useLayoutEffect(() => {
    following.current = true
  }, [expanded])
  useLayoutEffect(() => {
    const el = lines.current
    if (el && following.current) el.scrollTop = el.scrollHeight
  }, [finals, interim, expanded, me])

  return (
    <div className="transcript" onClick={onToggle}>
      {status && <span className="checking">{status}</span>}
      {hint}
      <div
        ref={lines}
        className={`lines ${expanded ? 'expanded' : ''}`}
        onScroll={(e) => {
          const el = e.currentTarget
          following.current = !expanded || el.scrollHeight - el.scrollTop - el.clientHeight < 40
        }}
      >
      {shown.map((g, i) => {
        const label = speakerLabel(g.spk, me)
        return (
          <div className={`seg ${label === 'Me' ? 'mine' : ''}`} key={i}>
            {label && (
              <button
                className={`who ${label === 'Me' ? 'me' : ''}`}
                onClick={(e) => {
                  e.stopPropagation()
                  onPickMe(g.spk!)
                }}
                title="Tap to mark this voice as yours"
              >
                {label}
              </button>
            )}
            {g.text}
          </div>
        )
      })}
      {interim.text && (
        <div className="seg interim">
          {speakerLabel(interim.spk, me) && <span className="who ghost">{speakerLabel(interim.spk, me)}</span>}
          {interim.text}
        </div>
      )}
      {empty && <span className="muted">{placeholder}</span>}
      </div>
    </div>
  )
}
