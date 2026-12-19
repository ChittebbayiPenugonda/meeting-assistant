// A piece of transcript from one speaker. `spk` is set only when the speech
// engine can tell voices apart (Deepgram); Safari's recognizer leaves it empty.
export interface Seg {
  text: string
  spk?: string // "<connection>:<speaker number>"
  t?: number // when it was heard (ms since epoch)
}

export interface Group {
  spk?: string
  text: string
}

/** Merges consecutive segments from the same speaker. */
export function group(segs: Seg[]): Group[] {
  const out: Group[] = []
  for (const s of segs) {
    if (!s.text) continue
    const last = out[out.length - 1]
    if (last && last.spk === s.spk) last.text += ' ' + s.text
    else out.push({ spk: s.spk, text: s.text })
  }
  return out
}

// ---------- who is speaking ----------
// Speaker numbers restart with every connection, so "me" is one id per
// connection. Keeping them all lets earlier lines stay labeled correctly.

export const connectionOf = (spk: string) => spk.split(':')[0]

export function speakerLabel(spk: string | undefined, me: string[]): string | null {
  if (!spk) return null
  if (me.includes(spk)) return 'Me'
  if (me.some((m) => connectionOf(m) === connectionOf(spk))) return 'Them'
  return `Speaker ${Number(spk.split(':')[1] ?? 0) + 1}`
}

/** Marks a voice as the user's, or unmarks it if it already was. */
export function toggleMe(me: string[], spk: string): string[] {
  if (me.includes(spk)) return me.filter((m) => m !== spk)
  return [...me.filter((m) => connectionOf(m) !== connectionOf(spk)), spk]
}

// ---------- looking back ----------

export const WHOLE_CALL = 0
/** Look-back for automatic answers, which fire on every phrase. */
export const AUTO_MINUTES = 3
// About 30k tokens: over two hours of talking. Past this the oldest lines are
// left out, and the model is told so.
const MAX_CHARS = 120_000
const LINE_GAP_MS = 20_000
const FALLBACK_SEGS = 12

export const spanLabel = (minutes: number) =>
  minutes === WHOLE_CALL ? 'Whole call' : minutes === 60 ? 'Last hour' : `Last ${minutes} min`

const NUMBERS: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, fifteen: 15, twenty: 20, thirty: 30 }

/**
 * A look-back named in the question itself ("what did they say in the last 10
 * minutes", "summarize the whole call"), or null if it doesn't name one.
 */
export function minutesFromText(text: string): number | null {
  const s = text.toLowerCase().replace(/\b[a-z]+\b/g, (w) => (Object.hasOwn(NUMBERS, w) ? String(NUMBERS[w]) : w))
  if (/\b(whole|entire|full)\s+(call|meeting|conversation|transcript|interview)\b/.test(s)) return WHOLE_CALL
  const m = /\b(?:last|past|previous)\s+(?:(\d+(?:\.\d+)?)\s*|(an?|half an?|couple(?: of)?|few)\s+)?(seconds?|secs?|minutes?|mins?|hours?|hrs?)\b/.exec(s)
  if (!m) return null
  const word = m[2] ?? ''
  const n = m[1] ? Number(m[1]) : word.startsWith('half') ? 0.5 : word.startsWith('couple') ? 2 : word === 'few' ? 5 : 1
  const unit = m[3][0] === 's' ? 1 / 60 : m[3][0] === 'h' ? 60 : 1
  return Math.max(1, Math.ceil(n * unit))
}

const clock = (t: number) =>
  new Date(t).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', second: '2-digit' })

export interface Recall {
  text: string
  /** Plain-words description of what the text covers, for the model. */
  covers: string
}

/**
 * The stretch of transcript an answer should read: every line from the last
 * `minutes`, plus the phrase still being spoken. `now` is the end of the
 * window: the present during a call, or the last line once it has stopped.
 */
export function recall(segs: Seg[], interim: Seg, me: string[], minutes: number, now: number): Recall {
  const cutoff = minutes === WHOLE_CALL ? -Infinity : now - minutes * 60_000
  let picked = segs.filter((s) => s.text && (s.t ?? now) >= cutoff)
  let covers = minutes === WHOLE_CALL ? 'the whole call so far' : `the last ${minutes} minute${minutes === 1 ? '' : 's'} of the call`
  if (!picked.length && !interim.text && segs.length) {
    picked = segs.slice(-FALLBACK_SEGS)
    covers = `nothing was said in the last ${minutes} minute${minutes === 1 ? '' : 's'}; these are the last lines before that`
  }
  if (interim.text) picked = [...picked, { ...interim, t: interim.t ?? now }]

  // One line per turn, starting a new one after a pause so times stay useful.
  const lines: { spk?: string; text: string; from: number; to: number }[] = []
  for (const s of picked) {
    const t = s.t ?? now
    const last = lines[lines.length - 1]
    if (last && last.spk === s.spk && t - last.to < LINE_GAP_MS && t - last.from < 60_000) {
      last.text += ' ' + s.text
      last.to = t
    } else lines.push({ spk: s.spk, text: s.text, from: t, to: t })
  }
  const out: string[] = []
  let used = 0
  for (let i = lines.length - 1; i >= 0; i--) {
    const l = lines[i]
    const who = speakerLabel(l.spk, me)
    const line = `[${clock(l.from)}] ${who ? who + ': ' : ''}${l.text}`
    if (used + line.length > MAX_CHARS && out.length) {
      covers += ' (too long to include in full: the oldest part is left out)'
      break
    }
    out.push(line)
    used += line.length + 1
  }
  return { text: out.reverse().join('\n'), covers }
}
