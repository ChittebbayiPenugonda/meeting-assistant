import test from 'node:test'
import assert from 'node:assert/strict'
import { shortcutMessage } from '../src/buttons.ts'

test('a tap sends the shortcut with anything typed after it', () => {
  assert.equal(shortcutMessage('rv', ''), 'rv')
  assert.equal(shortcutMessage('pr', '  handle duplicates \n'), 'pr handle duplicates')
})
