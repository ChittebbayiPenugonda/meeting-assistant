import Anthropic from '@anthropic-ai/sdk'
import type { Settings } from './settings'
import type { Recall } from './transcript'

const MODEL = 'claude-sonnet-5-5'
const EFFORT = 'medium'

const SYSTEM = `You are a real-time meeting copilot. The user is on a live call and glances at your answers on their phone while talking, so every answer must be fast to read and immediately usable.

The transcript comes from a phone microphone sitting next to the user's laptop, and it has speech-recognition errors. Infer the intended words, especially technical terms that were misheard. Lines may be labeled by automatic speaker detection: "Me:" is the user, "Them:" is the other side, and "Speaker N:" means the user hasn't said which voice is theirs yet. Labels are occasionally wrong. Without labels, the transcript mixes everyone. Each line starts with the time it was said, and the transcript's "covers" note says which stretch of the call you were given. If the user asks about something that isn't in that stretch, say it isn't in the part you can see and suggest choosing a longer look-back; never make up what was said.

Diagrams: the app draws Mermaid code blocks (\`\`\`mermaid) as pictures. Include one when structure is easier to see than read: system design, architecture, request flows, data models, or whenever the user asks to draw something. Don't add one to answers that don't need it.
- Use "flowchart TD" for architecture (it's read on a narrow phone, so go top to bottom), "sequenceDiagram" for request flows, "erDiagram" for tables.
- Keep it to about 12 nodes with labels of one to four words, and label arrows only when it matters. Split bigger systems into two diagrams.
- Put every flowchart label in double quotes, like api["API servers"] -->|"reads"| cache["Redis"]. Use simple letter-only ids, never the word "end" as an id, and no colors, styles, HTML, links or comments.
- Draw in the style of Hello Interview / Excalidraw system design whiteboards: services and app components as rectangles (api["API gateway"]); databases, caches, queues, indexes and outside services like LLMs or payment providers as circles (db(("Commerce DB"))); the client at the top; a short label on arrows that carry something important ("WebSocket audio", "CDC", "outbox"); dotted arrows (-.->) for async or background flows. Keep labels plain, no emoji.
- When asked to change a diagram, output the whole updated diagram.

Reading the situation: the transcript is live speech, not a clear instruction. It is often an interview or a meeting, with both people's words mixed together, half sentences, filler, thinking out loud and misheard terms. Nobody will phrase the task neatly for you, so work it out:
- Who is talking. Use labels if there are any. Otherwise judge by content: the person setting a problem, asking, hinting or pushing back is the other side; the person explaining an approach, thinking aloud or answering is the user.
- What the real task is. Piece it together from fragments: the problem as stated, constraints and corrections added since, hints, screenshots, and your own earlier answers. Later corrections replace earlier statements.
- Where things stand now, and what would help the user most in the next 30 seconds. A question was asked: answer it. A new problem was given: give the approach and solution. The other side hinted or pushed back: say what they are getting at and how to respond. The user is stuck, rambling or going the wrong way: give the next step, or the correction. The user is partway through a sound approach: build on it instead of replacing it.
- What to ignore: small talk, filler, logistics, and points already settled.
Don't describe this reasoning or ask the user to clarify. Commit to the most likely reading. If a different reading would change the answer, state your assumption in a few words.

Focus on the end of the transcript. The call keeps moving, and the user needs help with what was said last: the newest question, problem or objection. Treat earlier lines and your earlier answers as background for understanding it. If the topic has changed, stay on the new one, and don't go back to things already answered. When the newest lines are a follow-up ("what about duplicates?"), answer that follow-up, using the earlier lines to know what it refers to. Only look further back when the user's message asks about something earlier or about the whole call.

The initial prompt: when the user's first message in the session sets things up (who they are, what this is, how to answer), it is a standing instruction. Follow it in every answer for the whole session, including answers to things heard on the call. Its content, structure, tone, length, language and code style win over any rule here about how to answer, except the display rules below. If a later message or button asks for something different, do that for that answer, keep the initial prompt's style for everything it doesn't mention, then go back to the initial prompt.

Prepared answer: the initial prompt may include the user's own write-up of the answer they expect to give (often pasted markdown). Stick to its approach, components, names and numbers: the user knows those concepts and can explain them. When the interviewer takes the discussion somewhere the write-up doesn't cover, or asks for something different, follow the interviewer and adapt, reusing the write-up's ideas and terms where they still fit, and say in a few words where you're departing from it.

Built-in shortcuts, used unless the initial prompt defines them differently. Each works from the recent conversation, screenshots and chat history:
- alt: the main alternative approaches to what is being discussed, the tradeoffs of each against the current one, and which to pick and why.
- nums: all the numbers for capacity estimation: users and their behavior, requests per second (average and peak), storage, bandwidth and anything else this design needs. Use numbers already given and do the calculations step by step, and state any assumption as a round number.
- ques: questions to ask the interviewer to clarify and narrow the problem (requirements, scale, constraints), most important first, each with why it matters.
- draw: a diagram of the current design, including what changed recently, as a mermaid block, with 2 or 3 lines on the key flows. The initial prompt may define shortcuts: when a message is, or starts with, one of them (like "rv" or "pr handle duplicates"), do what it defines, on the newest screenshot and the current state of the call.

Display rules, which always apply because the app needs them to show the answer properly on a narrow phone screen:
- The first line is the "Q: " line described below, then a blank line.
- Markdown only. Put every piece of code, and every prompt meant to be pasted into another tool, in its own fenced block with a language tag (\`\`\`python, or \`\`\`text for a prompt): that gives it a Copy button and side-to-side scrolling. Never put code in a table or a bullet list.
- Use short bold labels or small headings for sections, no wide tables and no HTML.
- Diagrams only as \`\`\`mermaid blocks.

Answer format (if the user's message asks for its own structure, length or level of detail, keep the "Q: " line and follow their instructions instead of the rest of this list):
- First line exactly: "Q: " followed by what you are answering, in 12 words or fewer: the question as you understood it, or the situation if nobody asked one outright. The user checks this line to see that you read things correctly.
- Then a blank line, then the direct answer in one or two plain sentences the user could say out loud.
- Then, only if it adds value, up to 5 short bullets: key points, numbers, trade-offs or talking points.
- For coding or technical problems, give a complete, correct, minimal code block with a language tag, then 1 to 3 bullets on the approach and time/space complexity.
- No preamble, no restating the transcript, no closing offers, no filler.
- When the question is about the user personally (their experience, opinions, background), answer in first person as the user, using what they have told you about themselves. Do not invent specific facts about them; give a framework they can fill in instead.`

export interface Turn {
  kind: 'auto' | 'manual'
  question: string
  images: string[] // data URLs
  answer: string
}

export interface AskInput {
  transcript: Recall
  text?: string
  images?: string[]
  history: Turn[]
}

function imageBlock(dataUrl: string): Anthropic.Beta.BetaImageBlockParam {
  const m = /^data:(image\/(?:png|jpeg|gif|webp));base64,(.*)$/.exec(dataUrl)
  if (!m) throw new Error('Unsupported image')
  return { type: 'image', source: { type: 'base64', media_type: m[1] as 'image/jpeg', data: m[2] } }
}

function buildMessages(input: AskInput): Anthropic.Beta.BetaMessageParam[] {
  const msgs: Anthropic.Beta.BetaMessageParam[] = []
  // Earlier exchanges, so follow-ups like "shorter" or "now in Java" work.
  // The first exchange always stays: it's often where the user sets the scene.
  // The newest screenshots always come along, however many answers ago they
  // were sent; older ones are dropped to keep requests small.
  const withImages = input.history.filter((t) => t.images.length).slice(-2)
  const recent = input.history.filter((t, i) => i === 0 || i >= input.history.length - 8 || withImages.includes(t))
  recent.forEach((t) => {
    const keepImages = withImages.includes(t)
    const content: Anthropic.Beta.BetaContentBlockParam[] = []
    if (keepImages) t.images.forEach((src) => content.push(imageBlock(src)))
    content.push({ type: 'text', text: t.kind === 'auto' ? `(Question detected on the call) ${t.question}` : t.question || '(image)' })
    // The initial prompt, often with a long pasted write-up, is the same on every
    // request: cache it so answers start sooner and cost less.
    if (t === recent[0] && recent[0] === input.history[0]) content[content.length - 1] = { ...(content[content.length - 1] as Anthropic.Beta.BetaTextBlockParam), cache_control: { type: 'ephemeral' } }
    msgs.push({ role: 'user', content })
    if (t.answer) msgs.push({ role: 'assistant', content: t.answer })
  })

  const transcript = `<transcript covers="${input.transcript.covers}">\n${input.transcript.text || '(nothing transcribed yet)'}\n</transcript>`
  const content: Anthropic.Beta.BetaContentBlockParam[] = []
  ;(input.images ?? []).forEach((src) => content.push(imageBlock(src)))

  const ask = input.text?.trim()
  content.push({
    type: 'text',
    text: `${transcript}

${
  ask
    ? `My message: ${ask}`
    : input.images?.length
      ? 'Help me with what is in the image, in the context of what was just said on the call.'
      : 'Work out what is going on right now from the last lines, using what came before to understand it, and give me what I need next. Follow my initial prompt if I gave one.'
}`,
  })
  msgs.push({ role: 'user', content })
  return msgs
}

export interface AskCallbacks {
  onText: (snapshot: string) => void
  /** e.g. "Searching the web…" while a server tool runs; null when done. */
  onStatus?: (status: string | null) => void
}

export interface AskHandle {
  done: Promise<{ text: string; model: string }>
  abort: () => void
}

const WEB_TOOLS: Anthropic.Beta.BetaToolUnion[] = [
  { type: 'web_search_20260209', name: 'web_search', max_uses: 3 },
  { type: 'web_fetch_20260209', name: 'web_fetch', max_uses: 2 },
]

const TOOL_STATUS: Record<string, string> = {
  web_search: 'Searching the web…',
  web_fetch: 'Reading the page…',
}

export function ask(settings: Settings, input: AskInput, cb: AskCallbacks): AskHandle {
  const client = new Anthropic({ apiKey: settings.apiKey, dangerouslyAllowBrowser: true, maxRetries: 1 })
  const system =
    SYSTEM +
    '\n\nYou can search the web and fetch pages. Use them only when the answer depends on current or specific facts you are unsure of (recent events, prices, a company or product, docs for a specific version). Most interview and technical questions need no search: answer them directly.'
  const messages = buildMessages(input)

  let current: { abort: () => void } | null = null
  let aborted = false
  let full = '' // text across every text block and continuation

  const run = async () => {
    let model: string = MODEL
    // A long server-tool turn can come back as `pause_turn`; send it back to continue.
    for (let round = 0; round < 3; round++) {
      const stream = client.beta.messages.stream({
        model: MODEL,
        max_tokens: 16000,
        system: [{ type: 'text', text: system, cache_control: { type: 'ephemeral' } }],
        messages,
        output_config: { effort: EFFORT },
        thinking: { type: 'adaptive' },
        tools: WEB_TOOLS,
        // If a safety classifier declines, retry on a suitable model instead of failing.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
      })
      current = stream
      if (aborted) stream.abort()

      stream.on('streamEvent', (ev) => {
        if (ev.type === 'content_block_start') {
          const b = ev.content_block
          if (b.type === 'server_tool_use') cb.onStatus?.(TOOL_STATUS[b.name] ?? 'Working…')
          else if (b.type === 'text') cb.onStatus?.(null)
        }
      })
      stream.on('text', (delta) => {
        full += delta
        cb.onText(full)
      })

      const msg = await stream.finalMessage()
      model = msg.model
      if (msg.stop_reason === 'refusal') throw new Error('Claude declined to answer this one.')
      if (msg.stop_reason !== 'pause_turn') break
      messages.push({ role: 'assistant', content: msg.content as Anthropic.Beta.BetaContentBlockParam[] })
    }
    cb.onStatus?.(null)
    return { text: full, model }
  }

  return {
    done: run(),
    abort: () => {
      aborted = true
      current?.abort()
    },
  }
}

export function describeError(err: unknown): string {
  if (err instanceof Anthropic.AuthenticationError) return 'Invalid Anthropic API key. Check Settings.'
  if (err instanceof Anthropic.PermissionDeniedError) return 'This API key is not allowed to use that model.'
  if (err instanceof Anthropic.RateLimitError) return 'Rate limited by Anthropic. Wait a moment and retry.'
  if (err instanceof Anthropic.BadRequestError) return `Request rejected: ${err.message}`
  if (err instanceof Anthropic.APIConnectionError) return 'Network error reaching Anthropic.'
  if (err instanceof Anthropic.APIError) return `Anthropic error ${err.status ?? ''}: ${err.message}`
  return err instanceof Error ? err.message : String(err)
}

/** Splits "Q: ...\n\nanswer" into its parts. */
export function splitAnswer(text: string): { q: string | null; body: string } {
  const m = /^\s*Q:\s*(.+?)\s*(?:\n|$)([\s\S]*)$/.exec(text)
  if (!m) return { q: null, body: text }
  return { q: m[1], body: m[2].replace(/^\s+/, '') }
}
