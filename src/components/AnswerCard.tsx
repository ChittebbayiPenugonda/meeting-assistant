import { useEffect, useState } from 'react'
import { Markdown } from './Markdown'
import { splitAnswer } from '../llm'

export interface Exchange {
  id: string
  kind: 'auto' | 'manual'
  label?: string // the quick button that asked it
  question: string
  images: string[]
  answer: string
  status: 'thinking' | 'streaming' | 'done' | 'error'
  error?: string
  model?: string
  note?: string // live status such as "Searching the web…"
}

export function AnswerCard({ x, defaultOpen }: { x: Exchange; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen)
  const [copied, setCopied] = useState(false)
  // Older cards collapse when a newer answer arrives.
  useEffect(() => setOpen(defaultOpen), [defaultOpen])

  const { q, body } = splitAnswer(x.answer)
  const title = (x.label && q ? `${x.label} · ${q}` : x.label) || q || x.question || (x.images.length ? 'Image' : 'Latest question')
  const live = x.status === 'thinking' || x.status === 'streaming'

  return (
    <article className={`card ${open ? 'open' : ''} ${x.kind}`}>
      <div className="card-top">
        <button className="card-head" onClick={() => setOpen((v) => !v)}>
          <span className={`tag ${x.kind}`}>{x.kind === 'auto' ? 'Heard' : 'You'}</span>
          <span className="title">{title}</span>
          {live && <span className="spinner" />}
        </button>
        {open && x.status === 'done' && (
          <button
            className="copy-answer"
            onClick={() => {
              navigator.clipboard.writeText(body).catch(() => {})
              setCopied(true)
              setTimeout(() => setCopied(false), 1200)
            }}
          >
            {copied ? 'Copied' : 'Copy'}
          </button>
        )}
      </div>
      {open && (
        <div className="card-body">
          {x.kind === 'manual' && (x.images.length > 0 || (!x.label && x.question && q && x.question !== q)) && (
            <div className="asked">
              {x.images.map((src, i) => (
                <img key={i} src={src} alt="" />
              ))}
              {!x.label && x.question && x.question !== q && <span>{x.question}</span>}
            </div>
          )}
          {x.status === 'thinking' && (
            <div className="dots">
              <i />
              <i />
              <i />
            </div>
          )}
          {x.note && live && <div className="note">{x.note}</div>}
          {body && (
            <div className="prose">
              <Markdown text={body} live={live} />
            </div>
          )}
          {x.error && <div className="err">{x.error}</div>}
        </div>
      )}
    </article>
  )
}
