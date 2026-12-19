/** A saved prompt. `minutes` is how far back it reads; unset follows the main screen. */
export interface QuickButton {
  id: string
  label: string
  prompt: string
  minutes?: number
}

export const DEFAULT_BUTTONS: QuickButton[] = [
  {
    id: 'debug',
    label: 'debug',
    prompt: `Read the most recent screenshot, focusing on the code and any error output visible. Explain in plain prose why the error is occurring, grounded only in what is shown. Then give the exact lines to change and what to replace them with, written precisely enough to copy. Never invent code, error messages, or causes not visible in the screenshot. If there is no code or error output to work from, say so in one line.`,
  },
  {
    id: 'full',
    label: 'full',
    prompt: `give the full response with all parts again.`,
  },
  {
    id: 'alt',
    label: 'alt',
    prompt: `Look at the last three minutes of the transcript and any code visible on the screen. Identify the current approach being discussed and what the interviewer has specifically raised or challenged. If the current approach already satisfies the interviewer's concern, acknowledge that briefly, then always go further and propose one concrete alternative approach that is relevant to the interviewer's specific point, even if it involves tradeoffs. State the tradeoffs clearly. Provide the alternative as actual code with every line commented to explain what it does and why. Never invent a problem the interviewer did not raise, and never stop at validating the existing approach alone. If there is no code or approach visible, say so in one line.`,
  },
  {
    id: 'code',
    label: 'code',
    prompt: `Scan the screen and the last three minutes of conversation, plus any relevant chat history, to identify the coding problem or task. If the problem is ambiguous, make a reasonable assumption and proceed. Start with a short high-level explanation covering the approach and all key data structures involved. Then write the full code, divided into clearly labeled sections with comments explaining what each part does. When a variable holds a list, dict, or set, its inline comment must show example contents, like \`# {"a": 2} key: char, value: count\`. If the code is C++, add comments explaining any non-obvious C++ syntax and provide the Python equivalent for each unfamiliar construct. Close with exactly two labeled lines: time complexity and space complexity. Never refuse or ask for clarification, commit to the most reasonable interpretation and write the code.`,
  },
]

// The first starter set. Any settings change used to save a copy of it, so an
// untouched copy is recognized and replaced by the current defaults.
const FIRST_SET = JSON.stringify([
  { id: 'say', label: 'What do I say?', prompt: 'What should I say next? Give me the words, ready to say out loud.' },
  { id: 'missed', label: 'What did I miss?', prompt: 'I stopped paying attention. Tell me the current topic, anything decided, and anything asked of me.' },
  { id: 'ask', label: 'Ask them', prompt: 'Give me three good questions I could ask them next, based on what was just said.' },
  { id: 'recap', label: 'Recap', prompt: 'Recap the call so far: main points, decisions and open items.', minutes: 0 },
])
export const isOldStarterSet = (b: unknown) => JSON.stringify(b) === FIRST_SET

/** The button whose prompt the text box starts with, and what was typed after it. */
export function matchButton(text: string, buttons: QuickButton[]): { button: QuickButton | null; extra: string } {
  let button: QuickButton | null = null
  for (const b of buttons) {
    if (b.prompt.trim() && text.startsWith(b.prompt) && b.prompt.length > (button?.prompt.length ?? 0)) button = b
  }
  return { button, extra: text.slice(button?.prompt.length ?? 0).trim() }
}

/** Text box contents after tapping `b`: puts its prompt in, swaps another button's out, or takes its own back out. */
export function tapButton(text: string, b: QuickButton, buttons: QuickButton[]): string {
  const { button, extra } = matchButton(text, buttons)
  if (button?.id === b.id) return extra
  return extra ? `${b.prompt}\n\n${extra}` : b.prompt
}
