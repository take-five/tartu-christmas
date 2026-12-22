import test from 'node:test'
import assert from 'node:assert/strict'
import { createChoice } from '../src/ui/choice.js'

const withStorage = (storage, run) => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, ...storage })
  try { run() } finally {
    if (before) Object.defineProperty(globalThis, 'localStorage', before)
    else delete globalThis.localStorage
  }
}

test('a choice is kept', () => {
  const kept = new Map()
  withStorage({ value: { getItem: (key) => kept.get(key) ?? null, setItem: (key, value) => kept.set(key, value) } }, () => {
    createChoice('a').write('on')
    assert.equal(createChoice('a').read(), 'on')
    assert.equal(createChoice('b').read(), null)
  })
})

test('a browser that blocks the storage gives no error and no choice', () => {
  withStorage({ get() { throw new Error('blocked') } }, () => {
    assert.doesNotThrow(() => createChoice('a').write('on'))
    assert.equal(createChoice('a').read(), null)
  })
})
