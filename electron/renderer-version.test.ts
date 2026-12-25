import assert from 'node:assert/strict'
import test from 'node:test'
import { compareDesktopVersions } from './renderer-version.ts'

test('newer screen pack sorts above the installed one', () => {
  assert.equal(compareDesktopVersions('0.1.48', '0.1.47'), 1)
  assert.equal(compareDesktopVersions('0.1.47', '0.1.48'), -1)
  assert.equal(compareDesktopVersions('0.1.48', '0.1.48'), 0)
  assert.equal(compareDesktopVersions('0.2.0', '0.1.99'), 1)
})
