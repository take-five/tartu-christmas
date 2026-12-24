import test from 'node:test'
import assert from 'node:assert/strict'
import { Cursor } from '../../src/player/Cursor.js'
import { noticeOf } from '../../src/ui/controlNotice.js'

/** A page with the rule of the browsers: a second request for the same element changes nothing. */
function open() {
  const page = Object.assign(new EventTarget(), { document: Object.assign(new EventTarget(), { pointerLockElement: null, hasFocus: () => true, visibilityState: 'visible' }), time: 0, asked: 0 })
  const change = (element) => {
    page.document.pointerLockElement = element
    page.document.dispatchEvent(new Event('pointerlockchange'))
  }
  const element = { requestPointerLock: () => void (page.asked++, change(element)) }
  page.document.exitPointerLock = () => change(null)
  const cursor = new Cursor(element, new Set(['KeyW']), page, () => page.time * 1000)
  return { page, element, cursor, change, types: () => cursor.report().events.map((e) => e.type) }
}

test('a click takes the lock, and clicks while the cursor moves ask for nothing', () => {
  const { page, cursor } = open()
  cursor.press()
  assert.equal(cursor.isLocked, true)
  page.time = 10
  cursor.moved(3, 0)
  page.time = 11
  cursor.press()
  assert.equal(page.asked, 1)
})

test('one click renews a lock that brings no movement', () => {
  const { page, cursor, types } = open()
  cursor.press()
  page.time = 5
  cursor.moved(0, 0)
  cursor.press()
  assert.equal(page.asked, 2)
  assert.equal(cursor.isLocked, true)
  assert.equal(cursor.lostAt, null)
  assert.deepEqual(types(), ['lock', 'renew', 'unlock', 'lock'])
  assert.equal(cursor.report().events[1].empty, 1)
})

test('the record has the pause before a movement and the keys of that time', () => {
  const { page, cursor } = open()
  cursor.press()
  page.time = 4
  cursor.moved(2, 1)
  page.time = 4.1
  cursor.moved(2, 1)
  assert.deepEqual(cursor.report().events.at(-1), { at: 4, type: 'moves again', still: 4, empty: 0, locked: true, focus: true, held: ['KeyW'] })
  assert.equal(cursor.report().events.length, 2)
})

test('the record keeps only the last events', () => {
  const { page, cursor } = open()
  for (let i = 0; i < 500; i++) page.dispatchEvent(new Event('blur'))
  assert.equal(cursor.report().events.length, 200)
})

test('a notice comes when the browser frees the cursor or the page loses the keys', () => {
  const { page, cursor, change } = open()
  assert.equal(noticeOf(cursor, 0), '')
  page.dispatchEvent(new Event('focus'))
  assert.equal(noticeOf(cursor, 0), '')
  cursor.press()
  assert.equal(noticeOf(cursor, 0), '')
  change(null)
  assert.match(noticeOf(cursor, 1000), /Click the picture/)
  assert.equal(noticeOf(cursor, 60_000), '')
  page.dispatchEvent(new Event('blur'))
  assert.match(noticeOf(cursor, 60_000), /keys/)
  page.dispatchEvent(new Event('focus'))
  assert.equal(noticeOf(cursor, 60_000), '')
})
