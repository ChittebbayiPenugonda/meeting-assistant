import { useCallback, useEffect, useRef, useState } from 'react'
import { ask, describeError, NO_QUESTION, splitAnswer, type AskHandle, type Turn } from './llm'
import { loadSettings, saveSettings, type Settings } from './settings'
import { createWebSpeech, webSpeechSupported } from './speech/webSpeech'
import { createDeepgram } from './speech/deepgram'
import type { SpeechEngine } from './speech/types'
import { fileToDataUrl } from './images'
import { AnswerCard, type Exchange } from './components/AnswerCard'
import { SettingsSheet } from './components/SettingsSheet'
import { TranscriptView } from './components/TranscriptView'
import { matchButton, tapButton } from './buttons'
import { CallsSheet } from './components/CallsSheet'
import { QuickBar } from './components/QuickBar'
import { createJournal, deleteMeeting, listMeetings, type Meeting } from './meetings'
import { AUTO_MINUTES, connectionOf, minutesFromText, recall, toggleMe, WHOLE_CALL, type Seg } from './transcript'

const uid = () => Math.random().toString(36).slice(2, 10)
const wordCount = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0)
const ENROLL_MS = 5000
const NO_SEG: Seg = { text: '' }
// Reopening the page this soon picks the call back up. Safari reloads tabs on
// its own, so a call must survive that without any taps.
const RESUME_MS = 30 * 60 * 1000

// The last opening prompt is offered again on the next call.
const OPENING_KEY = 'meeting-copilot.opening.v1'
const lastOpening = () => {
  try {
    return localStorage.getItem(OPENING_KEY) ?? ''
  } catch {
    return ''
  }
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [showSettings, setShowSettings] = useState(() => !loadSettings().apiKey)
  const [listening, setListening] = useState(false)
  const [finals, setFinals] = useState<Seg[]>([])
  const [interim, setInterim] = useState<Seg>(NO_SEG)
  const [me, setMeState] = useState<string[]>([])
  const [enrolling, setEnrolling] = useState(false)
  const [checking, setChecking] = useState<false | string>(false)
  const [exchanges, setExchanges] = useState<Exchange[]>([])
  const [text, setText] = useState('')
  const [opening, setOpening] = useState(lastOpening)
  const [images, setImages] = useState<string[]>([])
  const [banner, setBanner] = useState<string | null>(null)
  const [showTranscript, setShowTranscript] = useState(false)
  const [showCalls, setShowCalls] = useState(false)

  const settingsRef = useRef(settings)
  settingsRef.current = settings
  const finalsRef = useRef<Seg[]>([])
  const interimRef = useRef<Seg>(NO_SEG)
  const meRef = useRef<string[]>([]) // the user's speaker id on each connection
  const openingRef = useRef(opening)
  openingRef.current = opening
  const savedAnswers = useRef(0)
  const callRef = useRef({ id: uid(), startedAt: Date.now() })
  const enrollRef = useRef<Map<string, number> | null>(null) // word counts per speaker while learning your voice
  const exchangesRef = useRef<Exchange[]>([])
  exchangesRef.current = exchanges
  const engineRef = useRef<SpeechEngine | null>(null)
  const wantListenRef = useRef(false)
  const pauseTimer = useRef<number | undefined>(undefined)
  const consumedRef = useRef(0) // number of final segments already checked for questions
  const autoRef = useRef<{ handle: AskHandle; decided: boolean; noQuestion: boolean; startIdx: number } | null>(null)
  const autoPending = useRef(false)
  const wakeLock = useRef<any>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const updateSettings = (s: Settings) => {
    setSettings(s)
    saveSettings(s)
  }

  const patch = (id: string, p: Partial<Exchange>) =>
    setExchanges((xs) => xs.map((x) => (x.id === id ? { ...x, ...p } : x)))

  const history = (): Turn[] =>
    exchangesRef.current
      .filter((x) => x.status === 'done' && x.answer)
      .slice()
      .reverse() // state is newest-first
      .map((x) => ({ kind: x.kind, question: x.question, images: x.images, answer: x.answer }))

  // ---------- the saved call ----------

  const [journal] = useState(() =>
    createJournal(
      (): Meeting | null => {
        const answers = exchangesRef.current
          .filter((x) => x.status === 'done' && x.answer)
          .map(({ id, kind, label, question, answer, model }) => ({ id, kind, label, question, answer, model }))
        if (!finalsRef.current.length && !answers.length) return null
        return { ...callRef.current, updatedAt: Date.now(), segs: finalsRef.current, me: meRef.current, opening: openingRef.current, answers }
      },
      () => setBanner("Couldn't save this call in the browser. Everything still works, but a reload would lose it."),
    ),
  )

  // Show a saved call, or an empty one.
  const load = (m: Meeting | null) => {
    autoRef.current?.handle.abort()
    autoRef.current = null
    autoPending.current = false
    window.clearTimeout(pauseTimer.current)
    setChecking(false)
    callRef.current = m ? { id: m.id, startedAt: m.startedAt } : { id: uid(), startedAt: Date.now() }
    finalsRef.current = m?.segs ?? []
    consumedRef.current = finalsRef.current.length // never auto-answer old speech
    setFinals(finalsRef.current)
    meRef.current = m?.me ?? []
    setMeState(meRef.current)
    openingRef.current = m ? (m.opening ?? '') : lastOpening()
    setOpening(openingRef.current)
    const xs = (m?.answers ?? []).map((a): Exchange => ({ ...a, images: [], status: 'done' }))
    savedAnswers.current = xs.length // opening a call isn't a change to it
    exchangesRef.current = xs
    setExchanges(xs)
  }

  const openCall = async (m: Meeting | null) => {
    if (wantListenRef.current) stopListening()
    await journal.flush()
    load(m)
    setShowCalls(false)
  }

  useEffect(() => {
    listMeetings()
      .then(([latest]) => {
        // Don't replace anything that already started while storage was opening.
        if (wantListenRef.current || finalsRef.current.length || exchangesRef.current.length) return
        if (latest && Date.now() - latest.updatedAt < RESUME_MS) load(latest)
      })
      .catch(() => {})
    const save = () => {
      if (document.visibilityState === 'hidden') journal.flush()
    }
    document.addEventListener('visibilitychange', save)
    window.addEventListener('pagehide', journal.flush)
    return () => {
      document.removeEventListener('visibilitychange', save)
      window.removeEventListener('pagehide', journal.flush)
    }
  }, [])

  // Save when an answer finishes (not on every streamed word).
  const answered = exchanges.filter((x) => x.status === 'done').length
  useEffect(() => {
    if (answered > savedAnswers.current) journal.changed()
    savedAnswers.current = answered
  }, [answered])

  // The part of the call an answer reads. Once listening stops, "the last
  // 3 minutes" means the last 3 minutes of the call, not of the clock.
  const lookBack = (minutes: number) => {
    const last = finalsRef.current[finalsRef.current.length - 1]?.t
    const end = wantListenRef.current ? Date.now() : (last ?? Date.now())
    return recall(finalsRef.current, interimRef.current, meRef.current, minutes, end)
  }

  const setMe = (next: string[]) => {
    meRef.current = next
    setMeState(next)
    journal.changed()
  }
  const isMe = (spk?: string) => !!spk && meRef.current.includes(spk)

  // Speech from the other side only. Your own lines never trigger an answer.
  const othersText = (segs: Seg[]) =>
    segs
      .filter((x) => x.text && !isMe(x.spk))
      .map((x) => x.text)
      .join(' ')

  // ---------- automatic question detection ----------

  const runAutoCheck = useCallback(() => {
    const s = settingsRef.current
    if (!s.autoAnswer || !s.apiKey) {
      consumedRef.current = finalsRef.current.length
      return
    }
    if (autoRef.current) {
      // Never cancel a check in flight (that only makes answers later).
      // Re-check the newer speech as soon as it finishes.
      autoPending.current = true
      return
    }
    const startIdx = consumedRef.current
    const newSpeech = othersText([...finalsRef.current.slice(startIdx), interimRef.current])
    if (wordCount(newSpeech) < 3) {
      // Nothing (or only you) new; skip without spending a request.
      if (!othersText(finalsRef.current.slice(startIdx))) consumedRef.current = finalsRef.current.length
      return
    }
    consumedRef.current = finalsRef.current.length

    const id = uid()
    const started = performance.now()
    let created = false
    setChecking('checking for a question…')
    const handle = ask(
      s,
      { mode: 'auto', opening: openingRef.current, transcript: lookBack(AUTO_MINUTES), newSpeech, history: history() },
      {
        onText: (snap) => {
          const entry = autoRef.current
          if (!entry || entry.handle !== handle) return
          const t = snap.trimStart()
          if (!entry.decided) {
            if (NO_QUESTION.startsWith(t) || t.startsWith(NO_QUESTION)) {
              if (t.startsWith(NO_QUESTION)) {
                entry.noQuestion = true
                handle.abort()
              }
              return
            }
            entry.decided = true
            setChecking(false)
          }
          if (created) patch(id, { note: undefined })
          if (!created) {
            created = true
            setExchanges((xs) => [
              { id, kind: 'auto', question: '', images: [], answer: snap, status: 'streaming', ttft: performance.now() - started },
              ...xs,
            ])
          } else {
            patch(id, { answer: snap })
          }
        },
        onStatus: (st) => {
          if (created) patch(id, { note: st ?? undefined })
          else if (st) setChecking(st)
        },
      },
    )
    autoRef.current = { handle, decided: false, noQuestion: false, startIdx }

    handle.done
      .then(({ text, model }) => {
        if (created) {
          const { q } = splitAnswer(text)
          patch(id, { answer: text, question: q ?? newSpeech.slice(-160), status: 'done', model, note: undefined })
        }
      })
      .catch((err) => {
        if ((err as any)?.name === 'APIUserAbortError' || /abort/i.test(String(err))) {
          if (created) patch(id, { status: 'done' })
          return
        }
        if (created) patch(id, { status: 'error', error: describeError(err) })
        else setBanner(describeError(err))
      })
      .finally(() => {
        const entry = autoRef.current
        if (entry?.handle === handle) {
          autoRef.current = null
          setChecking(false)
          if (autoPending.current) {
            autoPending.current = false
            // The speech it rejected may have been the first half of a question:
            // check it again together with what came after (within reason).
            if (entry.noQuestion && finalsRef.current.length - entry.startIdx <= 8) {
              consumedRef.current = Math.min(consumedRef.current, entry.startIdx)
            }
            runAutoCheck()
          }
        }
      })
  }, [])

  // Committed speech is checked the instant it arrives. Interim text (which
  // Safari sometimes holds back from committing) is checked once it stops
  // changing between words, so we don't fire a request on every syllable.
  const INTERIM_SETTLE_MS = 300
  const onSpeechActivity = useCallback(
    (committed: boolean) => {
      window.clearTimeout(pauseTimer.current)
      if (committed) runAutoCheck()
      else pauseTimer.current = window.setTimeout(runAutoCheck, INTERIM_SETTLE_MS)
    },
    [runAutoCheck],
  )

  // ---------- listening ----------

  const acquireWakeLock = async () => {
    try {
      wakeLock.current = await (navigator as any).wakeLock?.request('screen')
    } catch {}
  }

  useEffect(() => {
    const onVis = () => {
      if (document.visibilityState === 'visible' && wantListenRef.current) acquireWakeLock()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  const startListening = async () => {
    const s = settingsRef.current
    setBanner(null)
    const countForEnroll = (t: string, spk?: string) => {
      if (enrollRef.current && spk) enrollRef.current.set(spk, (enrollRef.current.get(spk) ?? 0) + wordCount(t))
    }
    const handlers = {
      onInterim: (t: string, spk?: string) => {
        const seg = t ? { text: t, spk } : NO_SEG
        interimRef.current = seg
        setInterim(seg)
        // Don't schedule checks while you're the one talking.
        if (t && !isMe(spk)) onSpeechActivity(false)
      },
      onFinal: (t: string, spk?: string) => {
        countForEnroll(t, spk)
        finalsRef.current = [...finalsRef.current, { text: t, spk, t: Date.now() }]
        setFinals(finalsRef.current)
        journal.changed()
        if (!isMe(spk)) onSpeechActivity(true)
      },
      onError: (m: string) => setBanner(m),
      onState: (on: boolean) => {
        if (on) setListening(true)
        else if (!wantListenRef.current) setListening(false)
      },
    }
    let engine: SpeechEngine
    if (s.stt === 'deepgram') {
      if (!s.deepgramKey) {
        setBanner('Add a Deepgram API key in Settings, or switch to Safari speech.')
        return
      }
      engine = createDeepgram(s.deepgramKey, s.lang, handlers)
    } else {
      if (!webSpeechSupported()) {
        setBanner('This browser has no built-in speech recognition. Use Safari, or switch to Deepgram in Settings.')
        return
      }
      engine = createWebSpeech(s.lang, handlers)
    }
    engineRef.current = engine
    if (!finalsRef.current.length) callRef.current.startedAt = Date.now()
    // Ask the browser not to evict saved calls.
    navigator.storage?.persist?.().catch(() => {})
    wantListenRef.current = true
    setListening(true)
    acquireWakeLock()
    await engine.start()
  }

  const stopListening = () => {
    wantListenRef.current = false
    engineRef.current?.stop()
    engineRef.current = null
    setListening(false)
    setInterim(NO_SEG)
    interimRef.current = NO_SEG
    enrollRef.current = null
    setEnrolling(false)
    wakeLock.current?.release?.().catch(() => {})
    wakeLock.current = null
    journal.flush()
  }

  // ---------- manual ask ----------

  const send = () => {
    const s = settingsRef.current
    if (!s.apiKey) {
      setShowSettings(true)
      return
    }
    const q = text.trim()
    const { button, extra } = matchButton(text, s.buttons)
    // A look-back named in the question can widen the chosen one, never shrink it.
    const chosen = button?.minutes ?? s.lookBack
    const named = minutesFromText(q)
    const minutes = chosen === WHOLE_CALL || named === WHOLE_CALL ? WHOLE_CALL : Math.max(chosen, named ?? 0)
    const imgs = images
    const id = uid()
    const started = performance.now()
    let first = true
    setExchanges((xs) => [{ id, kind: 'manual', label: button ? button.label + (extra ? ` · ${extra}` : '') : undefined, question: q, images: imgs, answer: '', status: 'thinking' }, ...xs])
    setText('')
    setImages([])
    // Typing or "Answer now" covers the speech so far.
    consumedRef.current = finalsRef.current.length
    const handle = ask(
      s,
      { mode: 'manual', opening: openingRef.current, transcript: lookBack(minutes), text: q, images: imgs, history: history() },
      {
        onText: (snap) => {
          patch(id, first ? { answer: snap, status: 'streaming', ttft: performance.now() - started } : { answer: snap })
          first = false
        },
        onStatus: (st) => patch(id, { note: st ?? undefined }),
      },
    )
    handle.done
      .then(({ text, model }) => {
        const { q: detected } = splitAnswer(text)
        patch(id, { answer: text, status: 'done', model, note: undefined, question: q || detected || '' })
      })
      .catch((err) => patch(id, { status: 'error', error: describeError(err) }))
  }

  const addFiles = async (files: Iterable<File>) => {
    for (const f of files) {
      if (!f.type.startsWith('image/')) continue
      try {
        const url = await fileToDataUrl(f)
        setImages((xs) => [...xs, url])
      } catch {
        setBanner('Could not read that image.')
      }
    }
  }

  const onPaste = (e: React.ClipboardEvent) => {
    const files = Array.from(e.clipboardData.items)
      .filter((i) => i.kind === 'file' && i.type.startsWith('image/'))
      .map((i) => i.getAsFile())
      .filter((f): f is File => !!f)
    if (files.length) {
      e.preventDefault()
      addFiles(files)
    }
  }

  // "Learn my voice": for a few seconds, whoever talks most is you.
  const enroll = () => {
    enrollRef.current = new Map()
    setEnrolling(true)
    window.setTimeout(() => {
      const counts = enrollRef.current
      enrollRef.current = null
      setEnrolling(false)
      if (!counts) return
      const best = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]
      if (best) setMe(meRef.current.includes(best[0]) ? meRef.current : toggleMe(meRef.current, best[0]))
      else setBanner("Didn't catch your voice. Try again, speaking a full sentence, or tap a label in the transcript.")
    }, ENROLL_MS)
  }

  // Deletes a call for good. The pending save is dropped so it can't return.
  const forget = (id: string) => {
    journal.discard()
    deleteMeeting(id).catch(() => setBanner("Couldn't delete the saved copy of that call. Try again from Saved calls."))
  }

  const clearSession = () => {
    if (!confirm("Delete this call's transcript and answers? This cannot be undone.")) return
    forget(callRef.current.id)
    load(null)
    setShowSettings(false)
  }

  // The connection now in use: you're asked which voice is yours once on each.
  const lastVoice = interim.spk ?? finals[finals.length - 1]?.spk
  const voices = lastVoice && connectionOf(lastVoice)
  const canDiarize = listening && settings.stt === 'deepgram'
  const speakerHint = !canDiarize ? null : enrolling ? (
    <div className="hint live">Say a sentence or two now so I learn your voice…</div>
  ) : !me.some((m) => connectionOf(m) === voices) ? (
    <div className="hint" onClick={(e) => e.stopPropagation()}>
      Which voice is yours?{' '}
      <button className="link" onClick={enroll}>
        Learn my voice
      </button>{' '}
      or tap your label below.
    </div>
  ) : null

  const editOpening = (v: string) => {
    openingRef.current = v
    setOpening(v)
    try {
      localStorage.setItem(OPENING_KEY, v)
    } catch {}
    journal.changed()
  }

  const canSend = !!text.trim() || images.length > 0

  return (
    <div className="app">
      <header className="topbar">
        <button className={`listen ${listening ? 'on' : ''}`} onClick={listening ? stopListening : startListening}>
          <span className="dot" />
          {listening ? 'Listening' : 'Start listening'}
        </button>
        <button
          className={`chip ${settings.autoAnswer ? 'active' : ''}`}
          onClick={() => updateSettings({ ...settings, autoAnswer: !settings.autoAnswer })}
          title="Automatically answer questions heard on the call"
        >
          Auto {settings.autoAnswer ? 'on' : 'off'}
        </button>
        <button className="icon" onClick={() => journal.flush().then(() => setShowCalls(true))} aria-label="Saved calls">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/><path d="M12 7v5l3 2"/></svg>
        </button>
        <button className="icon settings" onClick={() => setShowSettings(true)} aria-label="Settings">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>
        </button>
      </header>

      <TranscriptView
        finals={finals}
        interim={interim}
        me={me}
        expanded={showTranscript}
        onToggle={() => setShowTranscript((v) => !v)}
        onPickMe={(spk) => setMe(toggleMe(meRef.current, spk))}
        status={checking}
        hint={speakerHint}
        placeholder={listening ? 'Listening… put the phone near your laptop speaker.' : 'Tap Start listening when the call begins.'}
      />

      {banner && (
        <div className="banner" onClick={() => setBanner(null)}>
          {banner}
        </div>
      )}

      <main className="feed">
        {exchanges.map((x, i) => (
          <AnswerCard key={x.id} x={x} defaultOpen={i === 0} />
        ))}
        {/* The start of the call, so it sits at the bottom once answers come in. */}
        <label className="opening">
          Opening prompt
          <textarea
            rows={exchanges.length ? 1 : 4}
            value={opening}
            placeholder="What is this call, and how should answers be written? Applies to every answer on this call."
            onChange={(e) => editOpening(e.target.value)}
          />
        </label>
        {exchanges.length === 0 && (
          <div className="empty">
            <p>Answers to questions heard on the call appear here, newest on top.</p>
            <p>You can also type, paste a screenshot, or tap <b>Answer</b> to answer the latest question right now.</p>
          </div>
        )}
      </main>

      <footer className="composer">
        {images.length > 0 && (
          <div className="thumbs">
            {images.map((src, i) => (
              <div className="thumb" key={i}>
                <img src={src} alt="" />
                <button onClick={() => setImages((xs) => xs.filter((_, j) => j !== i))} aria-label="Remove image">×</button>
              </div>
            ))}
          </div>
        )}
        <QuickBar
          minutes={settings.lookBack}
          onMinutes={(lookBack) => updateSettings({ ...settings, lookBack })}
          buttons={settings.buttons}
          activeId={matchButton(text, settings.buttons).button?.id}
          onPress={(b) => setText(tapButton(text, b, settings.buttons))}
        />
        <div className="row">
          <button className="icon attach" onClick={() => fileInput.current?.click()} aria-label="Add image">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>
          </button>
          <input
            ref={fileInput}
            type="file"
            accept="image/*"
            multiple
            hidden
            onChange={(e) => {
              if (e.target.files) addFiles(Array.from(e.target.files))
              e.target.value = ''
            }}
          />
          <textarea
            rows={1}
            value={text}
            placeholder="Ask or paste an image"
            onChange={(e) => setText(e.target.value)}
            onPaste={onPaste}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !('ontouchstart' in window)) {
                e.preventDefault()
                send()
              }
            }}
          />
          <button className="send" onClick={send}>
            {canSend ? 'Send' : 'Answer'}
          </button>
        </div>
      </footer>

      {showCalls && (
        <CallsSheet
          currentId={callRef.current.id}
          onOpen={openCall}
          onNew={() => openCall(null)}
          onDeleted={(id) => {
            if (id !== callRef.current.id) return
            if (wantListenRef.current) stopListening()
            journal.discard()
            load(null)
          }}
          onClose={() => setShowCalls(false)}
        />
      )}

      {showSettings && (
        <SettingsSheet
          settings={settings}
          onChange={updateSettings}
          onClose={() => setShowSettings(false)}
          onClear={clearSession}
          listening={listening}
        />
      )}
    </div>
  )
}
