import test from 'node:test'
import assert from 'node:assert/strict'
import { minutesFromText, recall, speakerLabel, toggleMe, WHOLE_CALL } from '../src/transcript.ts'

const NOW = 1_800_000_000_000
const at = (minAgo: number, text: string, spk?: string) => ({ text, spk, t: NOW - minAgo * 60_000 })
const none = { text: '' }

test('only the asked-for minutes are read', () => {
  const segs = [at(10, 'old topic'), at(2.9, 'inside'), at(0.5, 'recent')]
  const r = recall(segs, none, [], 3, NOW)
  assert.match(r.text, /inside/)
  assert.match(r.text, /recent/)
  assert.doesNotMatch(r.text, /old topic/)
  assert.equal(r.covers, 'the last 3 minutes of the call')
})

test('whole call reads everything', () => {
  assert.match(recall([at(90, 'first words'), at(0, 'now')], none, [], WHOLE_CALL, NOW).text, /first words/)
})

test('the phrase still being spoken is included', () => {
  assert.match(recall([at(1, 'so')], { text: 'how would you' }, [], 3, NOW).text, /how would you$/)
})

test('a quiet window falls back to the last lines and says so', () => {
  const r = recall([at(20, 'the budget is 40k')], none, [], 3, NOW)
  assert.match(r.text, /40k/)
  assert.match(r.covers, /nothing was said in the last 3 minutes/)
})

test('an over-long call drops the oldest lines and says so', () => {
  const segs = Array.from({ length: 400 }, (_, i) => at(400 - i, `line${i} ` + 'x'.repeat(1000)))
  const r = recall(segs, none, [], WHOLE_CALL, NOW)
  assert.ok(r.text.length <= 121_000)
  assert.match(r.text, /line399 /)
  assert.doesNotMatch(r.text, /line0 /)
  assert.match(r.covers, /oldest part is left out/)
})

test('look-back named in the question', () => {
  assert.equal(minutesFromText('what did they say in the last 10 minutes?'), 10)
  assert.equal(minutesFromText('recap the past 45 mins'), 45)
  assert.equal(minutesFromText('past half an hour'), 30)
  assert.equal(minutesFromText('what happened in the last hour'), 60)
  assert.equal(minutesFromText('last few minutes please'), 5)
  assert.equal(minutesFromText('last 30 seconds'), 1)
  assert.equal(minutesFromText('Look at the last three minutes of the transcript'), 3)
  assert.equal(minutesFromText('summarize the whole meeting'), WHOLE_CALL)
  assert.equal(minutesFromText('what was the last question?'), null)
  assert.equal(minutesFromText('find the last element'), null)
})

test('"me" is kept per connection', () => {
  let me = toggleMe([], '100:0')
  me = toggleMe(me, '200:1')
  assert.equal(speakerLabel('100:0', me), 'Me')
  assert.equal(speakerLabel('100:1', me), 'Them')
  assert.equal(speakerLabel('200:1', me), 'Me')
  assert.equal(speakerLabel('200:0', me), 'Them')
  assert.equal(speakerLabel('300:0', me), 'Speaker 1')
  assert.deepEqual(toggleMe(me, '200:0'), ['100:0', '200:0'])
  assert.deepEqual(toggleMe(me, '200:1'), ['100:0'])
})
