import { useEffect, useState } from 'react'
import { deleteMeeting, listMeetings, type Meeting } from '../meetings'

const when = (t: number) => new Date(t).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })

function length(m: Meeting): string {
  const last = m.segs[m.segs.length - 1]?.t ?? m.updatedAt
  const min = Math.round((last - m.startedAt) / 60_000)
  return min < 1 ? 'under a minute' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`
}

export function CallsSheet({
  currentId,
  onOpen,
  onNew,
  onDeleted,
  onClose,
}: {
  currentId: string
  onOpen: (m: Meeting) => void
  onNew: () => void
  onDeleted: (id: string) => void
  onClose: () => void
}) {
  const [calls, setCalls] = useState<Meeting[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => {
    listMeetings().then(setCalls, () => setError(true))
  }, [])

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label="Sessions">
      <div className="sheet-head">
        <h2>Sessions</h2>
        <button className="done" onClick={onClose}>
          Done
        </button>
      </div>
      <div className="sheet-body">
        <button className="new-call" onClick={onNew}>
          New session
        </button>
        {error && <p className="fine">This browser wouldn't open its storage, so sessions can't be saved here. Private tabs often do this.</p>}
        {calls?.length === 0 && <p className="fine">Nothing saved yet. Sessions save themselves as soon as something is heard or asked.</p>}
        {calls?.map((m) => (
          <div className="saved" key={m.id}>
            <button className="saved-open" onClick={() => onOpen(m)}>
              <b>
                {when(m.startedAt)} · {length(m)}
                {m.id === currentId && <em> · open now</em>}
              </b>
              <span>{m.segs.slice(0, 12).map((s) => s.text).join(' ') || m.answers[m.answers.length - 1]?.question || 'No speech'}</span>
            </button>
            <button
              className="saved-del"
              aria-label={`Delete session from ${when(m.startedAt)}`}
              onClick={async () => {
                if (!confirm('Delete this session and its transcript? This cannot be undone.')) return
                onDeleted(m.id) // first, so the open call can't be written back
                try {
                  await deleteMeeting(m.id)
                  setCalls((cs) => cs?.filter((c) => c.id !== m.id) ?? null)
                } catch {
                  setError(true)
                }
              }}
            >
              ✕
            </button>
          </div>
        ))}
        <p className="fine">
          Saved only in this browser. Safari can clear a site's data if you don't open it for about a week, so copy out anything you need to keep.
        </p>
      </div>
    </div>
  )
}
