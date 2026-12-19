# Meeting Copilot

A live assistant for customer calls. Keep your iPhone next to your laptop during a sales, support or customer-success call. It listens, notices when the customer asks something, and puts a short, clear answer on your screen within a second or two, so you can respond confidently without putting anyone on hold.

It's powered by Claude. It runs entirely in Safari on your phone, and there's nothing to install on your laptop and no server to run.

## What it does

- **Answers customer questions as they come up.** Pricing, product capabilities, integrations, troubleshooting steps, policy details: each answer opens with a one-line restatement of the question, then a sentence you can say out loud, then a few supporting points.
- **Knows your business.** Paste product notes, pricing, FAQs, talk tracks or account details into *About me and this call* in Settings, and answers draw on them.
- **Tells you and the customer apart.** With Deepgram speech recognition, the transcript shows **Me** and **Them**, and only the customer's questions trigger answers.
- **Remembers the call.** The transcript is saved with times as the call goes, so a reload or closed tab doesn't lose it. Questions read the last 3 minutes by default; pick anything from 1 minute to the whole call next to the quick buttons, or just say it ("what did they want in the last 20 minutes?"). Past calls are under the clock icon, and you can open one and ask about it.
- **Opening prompt.** Write what the call is and how you want answers at the start. It applies to every answer on that call, is saved with it, and is offered again on the next one.
- **Quick buttons.** Saved prompts above the text box. A tap fills the box without sending, so you can attach a screenshot or add a note first; tap again to take it back out. Rename, reorder, rewrite or add your own in Settings, and choose how far back each one reads.
- **Looks things up.** When a question needs current or specific facts, Claude can search the web or read a link you paste.
- **Handles screenshots and photos.** Paste a screenshot of an error, a dashboard or an email, or take a photo of your laptop screen, and ask about it.
- **Takes typed questions.** Type anything, ask follow-ups like "shorter" or "more detail on the second point", or tap **Answer** to answer the customer's latest question right away.
- **Shows technical answers properly.** Configuration snippets, API examples and code come back formatted, with a copy button.

## Getting started

1. Open **https://chittebbayipenugonda.github.io/meeting-assistant/** in Safari on your iPhone.
2. Paste an Anthropic API key from [console.anthropic.com](https://console.anthropic.com). API usage is billed separately from a Claude subscription, so add credits, and set a monthly spend limit there.
3. Optionally, fill in *About me and this call* with your role, product and anything else the assistant should know.
4. When the call starts, tap **Start listening** and allow the microphone.
5. Play the call through your laptop's **speakers**, not headphones, so the phone can hear the customer. Keep the page open; the screen stays on while the app is listening.

### Speech recognition

| Option | Cost | Notes |
|---|---|---|
| Safari built-in | Free | Works in a Safari tab, but usually not after "Add to Home Screen". Can't tell speakers apart |
| Deepgram | Pay as you go (free credit to start) | More accurate on long calls, labels each speaker, works from the Home Screen. Needs a Deepgram API key |

With Deepgram, tell the app which voice is yours once per session. Either tap **Learn my voice** and talk for a few seconds, or tap the speaker label on one of your own lines.

### Settings

| Setting | Default | Notes |
|---|---|---|
| Model | Sonnet 5.5 | Opus 5.5 is the most capable but slower; Haiku 5.5 is the fastest and cheapest |
| Thinking effort | Low | Raise it for complex technical questions |
| Think before answering | Off | Improves hard answers but delays the first word. Opus always thinks |
| Web search | On | Used only when a question needs current facts ($10 per 1,000 searches). An org admin may need to allow it in the Anthropic Console |
| Fast mode | Off | Opus only: faster output at twice the price |
| Auto | On | Turn it off to answer only when you tap **Answer** |

## How it works

```
laptop speaker ──► iPhone mic ──► speech-to-text ──► transcript (Me / Them)
                                   (Safari or Deepgram)          │
                                                                 ▼
                              each new phrase from the customer ──► Claude: "anything to answer?"
                                                                 │
                                          nothing ◄──────────────┤ (ignored)
                                                                 ▼
                                                   answer streams onto the screen
```

- Each phrase from the customer is sent to Claude as soon as it's transcribed, together with the last 3 minutes of the conversation and the questions already answered.
- If there's nothing to answer, the request stops after a few words and nothing appears. Otherwise the answer streams in, with the newest on top.
- Requests are never cancelled midway. A question split across two phrases is checked again as a whole.
- The app is a static site. Your phone talks directly to Anthropic (and to Deepgram, if you use it) with your own keys.

### Cost

Every new phrase from the customer is one small Claude request. On Sonnet 5.5, a busy one-hour call typically comes to around $1–3. Haiku 5.5 is about 20× cheaper. To pay only for questions you choose, turn **Auto** off.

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
- Transcripts and answers are saved only in your browser, until you delete them under the clock icon or clear the site's data. Pasted images are not saved. Safari may clear a site's data after about a week without a visit.
- Recording and transcription rules vary by place and by company. Let customers know when a call is being transcribed, and follow your organization's policies.

## Development

```bash
npm install
npm run dev
```

The app is Vite + React + TypeScript and uses the Anthropic TypeScript SDK in the browser. Safari only allows the microphone on HTTPS or `localhost`, so test listening on a phone with the deployed site.

Pushing to `main` deploys to GitHub Pages through `.github/workflows/deploy.yml`. For a new fork, set **Settings › Pages › Source** to **GitHub Actions** once.
