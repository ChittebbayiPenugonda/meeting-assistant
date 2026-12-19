import { useEffect, useState } from 'react'
import { deleteMeeting, listMeetings, type Meeting } from '../meetings'

const when = (t: number) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

// What was asked is the best reminder of a session; otherwise how it began.
const preview = (m: Meeting) => {
  const a = m.answers[0]
  return (a && (a.label ?? a.question)) || m.segs.slice(0, 12).map((s) => s.text).join(' ') || 'Session'
}

/** The opening screen: past sessions, most recent first. */
export function SessionList({ onOpen }: { onOpen: (m: Meeting) => void }) {
  const [sessions, setSessions] = useState<Meeting[]>([])
  const [error, setError] = useState(false)
  useEffect(() => {
    listMeetings().then(setSessions, () => setError(true))
  }, [])

  return (
    <>
      {error && <p className="fine">This browser wouldn't open its storage, so sessions can't be saved. Private tabs often do this.</p>}
      {sessions.map((m) => (
        <div className="saved" key={m.id}>
          <button className="saved-open" onClick={() => onOpen(m)}>
            <b>{preview(m)}</b>
            <span>{when(m.startedAt)}</span>
          </button>
          <button
            className="saved-del"
            aria-label={`Delete session from ${when(m.startedAt)}`}
            onClick={async () => {
              if (!confirm('Delete this session and its transcript? This cannot be undone.')) return
              try {
                await deleteMeeting(m.id)
                setSessions((all) => all.filter((x) => x.id !== m.id))
              } catch {
                setError(true)
              }
            }}
          >
            ✕
          </button>
        </div>
      ))}
    </>
  )
}
