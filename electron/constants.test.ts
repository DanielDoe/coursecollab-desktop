/**
 * Run: npx tsx --test electron/constants.test.ts
 */
import assert from 'node:assert/strict'
import test from 'node:test'
import { DESKTOP_LOGIN_PATH, resolveInitialStartPath } from './constants'

test('packaged builds always start at the portal picker', () => {
  assert.equal(
    resolveInitialStartPath(() => '/faculty/dashboard/management/projects', true),
    DESKTOP_LOGIN_PATH,
  )
})

test('development launch defers saved routes to the portal picker', () => {
  assert.equal(
    resolveInitialStartPath(() => '/faculty/dashboard/management/projects', false),
    DESKTOP_LOGIN_PATH,
  )
  assert.equal(resolveInitialStartPath(() => null, false), DESKTOP_LOGIN_PATH)
})

test('a stale route cannot prevent the portal picker from opening', () => {
  for (const packaged of [false, true]) {
    assert.equal(resolveInitialStartPath(() => { throw Error('stale route') }, packaged), DESKTOP_LOGIN_PATH)
  }
})
