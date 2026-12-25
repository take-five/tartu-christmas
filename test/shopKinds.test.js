import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import CELLS from '../src/city/facade/shopCells.json' with { type: 'json' }
import { WORDS } from '../src/city/facade/labels.js'
import SHOPS from '../src/data/shops.json' with { type: 'json' }
import { kindAt, shopsIn } from '../src/city/facade/shopsIn.js'
import { SHOP_KINDS, frontCell, kindTable, roomCell, shopSeed, wordOf } from '../src/city/facade/shopKinds.js'

test('the seed of a shop keeps its kind, its variation and whether it is a door', () => {
  SHOP_KINDS.forEach((kind, i) => {
    assert.equal(Math.floor(shopSeed(kind, 0)), i + 2)
    assert.equal(Math.floor(Math.fround(shopSeed(kind, 0.9999999))), i + 2)
    assert.equal(Math.floor(shopSeed(kind, 0.5, true)), i + 34)
  })
  // Homes have seeds below 1, offices below 2, and doors start at 32.
  assert.ok(SHOP_KINDS.length + 2 <= 32)
  assert.throws(() => shopSeed('zoo', 0.5), /no such kind of shop: zoo/)
})

test('a word on a sign agrees with the kind of the shop and is on the text sheet', () => {
  for (const kind of SHOP_KINDS) {
    const word = wordOf(kind, (words) => words[0])
    if (word !== null) assert.ok(WORDS.includes(word), `${kind}: ${word}`)
  }
  assert.equal(wordOf('books', (words) => words[0]), 'RAAMATUD')
  assert.equal(wordOf('empty', () => assert.fail('an empty room has no word')), null)
})

test('no two pictures share a cell of their sheet, and the table names only pictures that exist', () => {
  const taken = CELLS.fronts.flatMap((name) => {
    const [x, y, high] = frontCell(name)
    return Array.from({ length: high }, (_, k) => `${x},${y + k}`)
  })
  assert.equal(new Set(taken).size, taken.length)
  assert.ok(taken.every((cell) => Number(cell[2]) < 7))
  // The seats are three cells high, and their name stands in the list for all three.
  assert.equal(new Set(CELLS.rooms.map((name) => `${roomCell(name)}`)).size, CELLS.rooms.length - 4)
  for (const name of ['seats', 'seats-behind']) {
    const [column, row] = roomCell(name)
    for (const k of [1, 2]) assert.equal(CELLS.rooms[(row + k) * 4 + column], name)
  }
  assert.match(kindTable(), /const vec4 ROOMS\[ 29 \]/)
  for (const file of ['shop_fronts', 'shop_rooms']) assert.ok(existsSync(new URL(`../public/tex/${file}.avif`, import.meta.url)))
})

test('a room has tables or other furniture, and each table is one of the twelve in the picture', () => {
  const values = (name) => [...kindTable().match(new RegExp(`${name}\\[ \\d+ \\] = .*`))[0].matchAll(/vec\d\( ([^)]*) \)/g)].map(([, list]) => list.split(', ').map(Number))
  const [seats, rooms] = [values('SEATS'), values('ROOMS')]
  assert.equal(seats.length, SHOP_KINDS.length + 1)
  const at = (kind) => seats[SHOP_KINDS.indexOf(kind) + 1]
  assert.deepEqual([at('cafe'), at('restaurant'), at('hall'), at('fast'), at('books')], [[0, 6], [3, 5], [8, 1], [9, 3], [0, 0]])
  seats.forEach(([first, count], k) => {
    assert.ok(first + count <= 12)
    if (count) assert.equal(rooms[k][0], -1)
  })
})

test('a window has the kind of the nearest shop in its own house', () => {
  // Any house around a known place finds that place, and a field far away finds none.
  const [x, z, kind] = SHOPS[0]
  const house = [[x - 4, z - 4], [x + 4, z - 4], [x + 4, z + 4], [x - 4, z + 4]]
  assert.ok(shopsIn(house).some((s) => s[2] === kind))
  assert.deepEqual(shopsIn([[90000, 0], [90010, 0], [90010, 10], [90000, 10]]), [])
  assert.equal(kindAt([[0, 0, 'books'], [10, 0, 'hair']], 7, 0), 'hair')
  assert.equal(kindAt([], 7, 0), null)
  assert.ok(SHOPS.every(([, , k]) => SHOP_KINDS.includes(k)))
})

test('cosmetics and pizza have rooms of their own', () => {
  const rooms = [...kindTable().match(/ROOMS\[ \d+ \] = .*/)[0].matchAll(/vec4\( ([^)]*) \)/g)].map(([, list]) => list.split(', ').map(Number))
  const at = (kind) => rooms[SHOP_KINDS.indexOf(kind) + 1]
  for (const kind of ['beauty', 'pizza']) assert.deepEqual(at(kind), [...roomCell(`middle-${kind}`), ...roomCell(`back-${kind}`)])
})
