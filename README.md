# Meeting Copilot

A live assistant for customer calls. Keep your iPhone next to your laptop during a sales, support or customer-success call. It listens, and when the customer asks something, one tap puts a short, clear answer on your screen, so you can respond confidently without putting anyone on hold.

It's powered by Claude. It runs entirely in Safari on your phone, and there's nothing to install on your laptop and no server to run.

## What it does

- **Answers customer questions with one tap.** Pricing, product capabilities, integrations, troubleshooting steps, policy details: each answer opens with a one-line restatement of the question, then a sentence you can say out loud, then a few supporting points.
- **Knows your business.** Paste product notes, pricing, FAQs, talk tracks or account details into your first message, and answers draw on them.
- **Tells you and the customer apart.** With Deepgram speech recognition, the transcript shows **Me** and **Them**, so Claude knows who said what.
- **Remembers the call.** The transcript is saved with times as the call goes, so a reload or closed tab doesn't lose it. Questions read the last 3 minutes by default; pick anything from 1 minute to the whole call next to the quick buttons, or just say it ("what did they want in the last 20 minutes?"). Each call is a session. The opening screen lists them: tap one to reopen it and ask about it, or tap **Listen** or send a message to start a new one.
- **Remembers the setup.** Start a session by sending a message about the call, your role or how you want answers. The first message stays in context for the whole session.
- **Shortcut buttons.** `alt`, `nums`, `ques` and `draw` send that word, with whatever is in the text box and any pasted screenshot. The app knows what they mean; your first message can redefine them. More are listed (hidden) in `src/buttons.ts`.
- **Prepared answer.** Paste your own write-up into your first message and answers stick to its approach, adapting when the interview goes elsewhere.
- **Looks things up.** When a question needs current or specific facts, Claude can search the web or read a link you paste.
- **Handles screenshots.** Copy a screenshot of an error, a dashboard or an email, tap the clipboard button, and ask about it. If your Mac and iPhone share an Apple account, a screenshot copied on the Mac (⌃⇧⌘4) can be pasted on the phone.
- **Takes typed questions.** Type anything, ask follow-ups like "shorter" or "more detail on the second point", or tap **Answer** to answer the customer's latest question right away.
- **Draws diagrams.** System designs, request flows and data models come back as pictures. Tap one to open it full screen and zoom, and ask for changes like "add a queue".
- **Shows technical answers properly.** Configuration snippets, API examples and code come back formatted, with a copy button.

## Getting started

1. Open **https://chittebbayipenugonda.github.io/meeting-assistant/** in Safari on your iPhone.
2. Paste an Anthropic API key from [console.anthropic.com](https://console.anthropic.com). API usage is billed separately from a Claude subscription, so add credits, and set a monthly spend limit there.
3. Optionally, send a first message with your role, product and anything else the assistant should know.
4. When the call starts, tap **Listen** and allow the microphone.
5. Play the call through your laptop's **speakers**, not headphones, so the phone can hear the customer. Keep the page open; the screen stays on while the app is listening.

### Speech recognition

| Option | Cost | Notes |
|---|---|---|
| Safari built-in | Free | Works in a Safari tab, but usually not after "Add to Home Screen". Can't tell speakers apart |
| Deepgram | Pay as you go (free credit to start) | More accurate on long calls, labels each speaker, works from the Home Screen. Needs a Deepgram API key |

With Deepgram, tell the app which voice is yours once per session. Either tap **Learn my voice** and talk for a few seconds, or tap the speaker label on one of your own lines.

### Defaults

There's nothing to tune. Answers use Claude Sonnet 5.5 at medium effort with web search on ($10 per 1,000 searches; an org admin may need to allow it in the Anthropic Console).

## How it works

```
laptop speaker ──► iPhone mic ──► speech-to-text ──► transcript, saved on your phone
                                   (Safari or Deepgram)     │
                                                            ▼  only when you tap Answer or Send
                                    the last 3 minutes + your message + screenshots
                                                            │
                                                            ▼
                                          Claude ──► answer on screen
```

- Nothing goes to Claude until you tap **Answer** or **Send**. Listening only builds the transcript.
- Each request carries the stretch of transcript you picked, recent questions and answers, and your latest screenshots.
- The app is a static site. Your phone talks directly to Anthropic (and to Deepgram, if you use it) with your own keys.

### Cost

You pay Anthropic only for the answers you ask for. Deepgram, if you use it, bills for the time spent listening.

## Practice Pad

**https://chittebbayipenugonda.github.io/meeting-assistant/practice/** is a CoderPad-style coding pad for your computer. Nothing to sign in to, and no keys needed.

- **Three panels:** the problem statement on the left, the editor in the middle, test cases and the console on the right.
- **Problems:** Two Sum, Valid Parentheses, Longest Substring Without Repeating Characters, Merge Intervals, Best Time to Buy and Sell Stock and Group Anagrams are built in. Pick **Custom problem** to paste your own. **Edit** changes any problem statement (Markdown), and **Restore** undoes your changes.
- **Test cases:** **Run tests** (⌘/Ctrl+') calls your function with each case's arguments and shows passed or failed, your output, any error, and anything printed during that case. Inputs and expected values are editable JSON, and you can add or delete cases. The function name is editable too.
- **Run** (⌘/Ctrl+Enter) runs the file as a script, with output in the console. Python 3 runs through Pyodide, which downloads once on first use, and JavaScript runs natively. Infinite loops are stopped automatically.
- **Saved in your browser:** your code for each problem and language, plus any edits to problems and tests.

## Privacy

- API keys are stored only in Safari on your phone, and are sent only to the services they belong to.
- Audio goes to Apple's speech service (Safari) or to Deepgram. Transcripts and images go to Anthropic.
- Transcripts and answers are saved only in your browser, until you delete them on the opening screen or clear the site's data. Pasted images are not saved. Safari may clear a site's data after about a week without a visit.
- Recording and transcription rules vary by place and by company. Let customers know when a call is being transcribed, and follow your organization's policies.

## Development

```bash
npm install
npm run dev
```

The app is Vite + React + TypeScript and uses the Anthropic TypeScript SDK in the browser. Safari only allows the microphone on HTTPS or `localhost`, so test listening on a phone with the deployed site.

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. For a new fork, set **Settings › Pages › Source** to **GitHub Actions** once.
