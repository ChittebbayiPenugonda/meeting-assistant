export type ModelId = 'claude-opus-5-5' | 'claude-sonnet-5-5' | 'claude-haiku-5-5'
export type Effort = 'low' | 'medium' | 'high'
export type SttProvider = 'webspeech' | 'deepgram'

/** A one-tap prompt. `minutes` is how far back it reads; unset follows the main screen. */
export interface QuickButton {
  id: string
  label: string
  prompt: string
  minutes?: number
}

export const DEFAULT_BUTTONS: QuickButton[] = [
  { id: 'say', label: 'What do I say?', prompt: 'What should I say next? Give me the words, ready to say out loud.' },
  { id: 'missed', label: 'What did I miss?', prompt: 'I stopped paying attention. Tell me the current topic, anything decided, and anything asked of me.' },
  { id: 'ask', label: 'Ask them', prompt: 'Give me three good questions I could ask them next, based on what was just said.' },
  { id: 'recap', label: 'Recap', prompt: 'Recap the call so far: main points, decisions and open items.', minutes: 0 },
]

export interface Settings {
  apiKey: string
  model: ModelId
  effort: Effort
  fast: boolean
  think: boolean
  webSearch: boolean
  autoAnswer: boolean
  stt: SttProvider
  deepgramKey: string
  lang: string
  context: string
  /** How many minutes of the call your questions read; 0 is the whole call. */
  lookBack: number
  buttons: QuickButton[]
}

export const MODELS: { id: ModelId; label: string }[] = [
  { id: 'claude-opus-5-5', label: 'Opus 5.5 (smartest)' },
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5 (fast, recommended)' },
  { id: 'claude-haiku-5-5', label: 'Haiku 5.5 (fastest, cheapest)' },
]

export const DEFAULTS: Settings = {
  apiKey: '',
  model: 'claude-sonnet-5-5',
  effort: 'low',
  fast: false,
  think: false,
  webSearch: true,
  autoAnswer: true,
  stt: 'webspeech',
  deepgramKey: '',
  lang: 'en-US',
  context: '',
  lookBack: 3,
  buttons: DEFAULT_BUTTONS,
}

const KEY = 'meeting-copilot.settings.v1'

// Everything lives in this browser's localStorage only. Nothing is sent
// anywhere except Anthropic (and Deepgram, if you pick it).
export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const saved = JSON.parse(raw)
      return { ...DEFAULTS, ...saved }
    }
  } catch {}
  return { ...DEFAULTS }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {}
}
