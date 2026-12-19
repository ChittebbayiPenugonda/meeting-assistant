export interface Settings {
  apiKey: string
  /** Optional. With a key, Deepgram does the listening; without, Safari does. */
  deepgramKey: string
  autoAnswer: boolean
  /** How many minutes of the call your questions read; 0 is the whole call. */
  lookBack: number
}

export const DEFAULTS: Settings = {
  apiKey: '',
  deepgramKey: '',
  autoAnswer: true,
  lookBack: 3,
}

const KEY = 'meeting-copilot.settings.v1'

// Everything lives in this browser's localStorage only. Nothing is sent
// anywhere except Anthropic (and Deepgram, if you add a key).
export function loadSettings(): Settings {
  try {
    const { apiKey, deepgramKey, autoAnswer, lookBack } = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
    return { apiKey, deepgramKey, autoAnswer, lookBack }
  } catch {}
  return { ...DEFAULTS }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {}
}

const OPENING_KEY = 'meeting-copilot.opening.v1'

/** The last opening prompt, offered again on the next session. */
export function loadOpening(): string {
  try {
    // Before opening prompts, this was "About me and this call" in Settings.
    const saved = localStorage.getItem(OPENING_KEY)
    if (saved !== null) return saved
    const context = JSON.parse(localStorage.getItem(KEY) || '{}').context ?? ''
    if (context) saveOpening(context)
    return context
  } catch {
    return ''
  }
}

export function saveOpening(text: string) {
  try {
    localStorage.setItem(OPENING_KEY, text)
  } catch {}
}
