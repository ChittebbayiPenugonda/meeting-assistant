/** A saved prompt shown above the text box. */
export interface QuickButton {
  id: string
  label: string
  prompt: string
  /** Kept here but not shown. Delete this line on a button to bring it back. */
  hidden?: boolean
}

const ALL: QuickButton[] = [
  {
    id: 'hl',
    label: 'hl',
    prompt: `Guide me at a high level on the current task, using the transcript, screenshots and chat history. 1. Where we are: one line on the current task, based on the latest part of the transcript. 2. Approach: the main idea in 2 to 4 bullets, naming the data structures and algorithms, with time and space complexity. Prefer the simplest approach that's fast enough. 3. Steps: small pieces I can build and check one at a time. 4. Next prompt: a short prompt I can paste into the AI coding tool for the next piece, stating the inputs, outputs, edge cases and expected complexity. 5. Say out loud: 1 or 2 sentences explaining my plan to the interviewer. Don't write full code.`,
  },
  {
    id: 'rv',
    label: 'rv',
    prompt: `Review the code in the newest screenshot. Summary: what it does in 2 or 3 sentences, each function in one line, and what the key variables hold, with a tiny example. Check: does it match the requirements in the transcript? List any bugs, missed edge cases, wrong assumptions, or worse complexity than needed, each with the exact line and the fix. Most important first, skip nitpicks. Verdict: one line, either "looks good" or "fix X first". If a fix is needed, give a short prompt I can paste into the AI coding tool, or the exact lines to change if it's small. If no code is visible, say so in one line.`,
  },
  {
    id: 'sum',
    label: 'sum',
    prompt: `Summarize the code in the newest screenshot: what it does, its structure with each function in one line, and how the data flows through it, using a tiny example. No review and no suggestions. If no code is visible, say so in one line.`,
  },
  {
    id: 'pr',
    label: 'pr',
    prompt: `Write a prompt I can paste into the AI coding tool. It should do what I describe below, or the next step of the current task if I describe nothing. Spell out the inputs, outputs, edge cases and constraints, using only requirements from the transcript, screenshots and chat history. Give just the prompt, in its own box.`,
  },
  {
    id: 'code',
    label: 'code',
    prompt: `Scan the screen and the last three minutes of conversation, plus any relevant chat history, to identify the coding problem or task. If the problem is ambiguous, make a reasonable assumption and proceed. Start with a short high-level explanation covering the approach and all key data structures involved. Then write the full code, divided into clearly labeled sections with comments explaining what each part does. When a variable holds a list, dict, or set, its inline comment must show example contents, like \`# {"a": 2} key: char, value: count\`. If the code is C++, add comments explaining any non-obvious C++ syntax and provide the Python equivalent for each unfamiliar construct. Close with exactly two labeled lines: time complexity and space complexity. Never refuse or ask for clarification, commit to the most reasonable interpretation and write the code.`,
  },
  {
    id: 'tests',
    label: 'tests',
    prompt: `Write a few simple test cases for the current problem as runnable code, in the language being used (Python if unclear). Use the transcript, screenshots and chat history to find the function's name, inputs and expected results. Include the examples from the problem, plus 2 or 3 edge cases such as the empty or smallest input and duplicates. Each test is one line that calls the function and prints pass or fail with the expected and actual output, with a comment saying what it tests. Never claim a test passed, since you can't run it. If I add a number or a part of the question below, only write tests for that part.`,
  },
  {
    id: 'tc',
    label: 'tc',
    prompt: `Give the time and space complexity of the current solution, step by step. Time: define the variables (like n = number of orders), then give the cost of each loop or key operation with a short reason (like "dict lookup O(1)" or "sorted() O(n log n)"). Show what multiplies because it's nested and what adds because it runs one after another, which part dominates, and the final Big-O. Space: each data structure and its max size, plus the recursion stack if any, and the total. Say out loud: one sentence summarizing it for the interviewer.`,
  },
  {
    id: 'xp',
    label: 'xp',
    prompt: `Explain what I name below in plain words: a concept, a line, or a piece of code. If I name nothing, explain the newest term, concept or piece of code that came up in the transcript or screenshot. Keep it short and use a tiny example.`,
  },
  {
    id: 'debug',
    label: 'debug',
    prompt: `Read the most recent screenshot, focusing on the code and any error output visible. Explain in plain prose why the error is occurring, grounded only in what is shown. Then give the exact lines to change and what to replace them with, written precisely enough to copy. Never invent code, error messages, or causes not visible in the screenshot. If there is no code or error output to work from, say so in one line.`,
  },
  {
    id: 'alt',
    label: 'alt',
    prompt: `Look at the last three minutes of the transcript and any code visible on the screen. Identify the current approach being discussed and what the interviewer has specifically raised or challenged. If the current approach already satisfies the interviewer's concern, acknowledge that briefly, then always go further and propose one concrete alternative approach that is relevant to the interviewer's specific point, even if it involves tradeoffs. State the tradeoffs clearly. Provide the alternative as actual code with every line commented to explain what it does and why. Never invent a problem the interviewer did not raise, and never stop at validating the existing approach alone. If there is no code or approach visible, say so in one line.`,
  },
  {
    id: 'full',
    label: 'full',
    prompt: `give the full response with all parts again.`,
  },
  {
    id: 'design',
    label: 'design',
    hidden: true,
    prompt: `Look at the last three minutes of the transcript, any screenshot and the chat history to identify the system design problem. Make reasonable assumptions and state them in one line. Start with a diagram of the high-level architecture, then walk through one request from start to finish. Then cover the data model, the main APIs, how it scales, what fails first, and the key tradeoffs, each in one or two short bullets. If a design is already being discussed, build on it instead of starting over, and redraw the diagram with what changed.`,
  },
]

export const BUTTONS = ALL.filter((b) => !b.hidden)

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
