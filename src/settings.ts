export interface Settings {
  apiKey: string
  /** Optional. With a key, Deepgram does the listening; without, Safari does. */
  deepgramKey: string
  /** How many minutes of the call your questions read; 0 is the whole call. */
  lookBack: number
}

export const DEFAULTS: Settings = {
  apiKey: '',
  deepgramKey: '',
  lookBack: 3,
}

const KEY = 'meeting-copilot.settings.v1'

// Everything lives in this browser's localStorage only. Nothing is sent
// anywhere except Anthropic (and Deepgram, if you add a key).
export function loadSettings(): Settings {
  try {
    const { apiKey, deepgramKey, lookBack } = { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || '{}') }
    return { apiKey, deepgramKey, lookBack }
  } catch {}
  return { ...DEFAULTS }
}

export function saveSettings(s: Settings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s))
  } catch {}
}
