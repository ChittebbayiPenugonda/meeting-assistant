import test from 'node:test'
import assert from 'node:assert/strict'
import { BUTTONS as B, matchButton, tapButton } from '../src/buttons.ts'

const debug = B.find((b) => b.id === 'debug')!
const code = B.find((b) => b.id === 'code')!

test('tapping fills, swaps and clears, keeping what you typed', () => {
  assert.equal(tapButton('', code, B), code.prompt)
  assert.equal(tapButton('in Java', code, B), `${code.prompt}\n\nin Java`)
  assert.equal(tapButton(`${code.prompt}\n\nin Java`, debug, B), `${debug.prompt}\n\nin Java`)
  assert.equal(tapButton(`${code.prompt}\n\nin Java`, code, B), 'in Java')
})

test('the sent text is traced back to its button', () => {
  const m = matchButton(`${code.prompt} use C++`, B)
  assert.equal(m.button?.id, 'code')
  assert.equal(m.extra, 'use C++')
  assert.equal(matchButton('hello', B).button, null)
})

test('the buttons shown, in order', () => {
  assert.deepEqual(B.map((b) => b.label), ['hl', 'rv', 'sum', 'pr', 'code', 'tests', 'tc', 'xp', 'debug', 'alt', 'full'])
})

test('no prompt starts with another, so a sent one is traced to the right button', () => {
  for (const b of B) assert.equal(matchButton(b.prompt, B).button?.id, b.id)
})
