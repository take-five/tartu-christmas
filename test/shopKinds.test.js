import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import CELLS from '../src/city/facade/shopCells.json' with { type: 'json' }
import { WORDS } from '../src/city/facade/labels.js'
import SHOPS from '../src/data/shops.json' with { type: 'json' }
import { kindAt, shopsIn } from '../src/city/facade/shopsIn.js'
import { hoursOf } from '../tools/shopWindows/hours.mjs'
import { kindOf } from '../tools/shopWindows/kindOf.mjs'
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
  assert.match(kindTable(), /const vec4 ROOMS\[ 31 \]/)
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

test('a fast food place shows its own food and not the wine of a restaurant', () => {
  const kinds = (list) => list.map(([name, cuisine, amenity = 'fast_food']) => kindOf({ name, cuisine, amenity }))
  // Names and tags of OpenStreetMap in Tartu.
  const fast = [['Hesburger', 'burger'], ["McDonald's", 'burger'], ['KFC', 'chicken'], ['Sirius Aardla', 'burger;pizza'], ['12 tooli', 'burger;kebab'], ['Kuum Koer']]
  assert.deepEqual(new Set(kinds(fast)), new Set(['fast']))
  const pizza = [['Pappa Pizza', 'pizza'], ['Tartu Ujula Pizzakiosk', 'pizza'], ['Pizzaministeerium', 'pizza'], ['Dodo Pizza', 'pizza', 'restaurant'], ['Ihamaru pizza', undefined, 'restaurant'], ['Sirius pitsakohvik', 'pizza', 'restaurant']]
  assert.deepEqual(new Set(kinds(pizza)), new Set(['pizza']))
  const kebab = [['Has Kebab', 'kebab'], ['Kebab stop', 'kebab'], ['Kebab corner', 'kebab'], ['kebab&wok', 'kebab']]
  assert.deepEqual(new Set(kinds(kebab)), new Set(['kebab']))
  const wok = [['Wok Stop', 'asian'], ['China Box', 'chinese;asian', 'cafe']]
  assert.deepEqual(new Set(kinds(wok)), new Set(['wok']))
  const sushi = [['Sushi King', 'sushi', 'restaurant'], ['MySushi', 'asian', 'restaurant'], ['Eva Sushi', 'sushi', 'restaurant']]
  assert.deepEqual(new Set(kinds(sushi)), new Set(['sushi']))
  const cafes = [['Samelini kohvik'], ['Kohvik Paragrahv'], ['Delta kohvik', 'salad;dessert;regional'], ['Blender', 'smoothie']]
  assert.deepEqual(new Set(kinds(cafes)), new Set(['cafe']))
  // These have pizza, kebab or noodles too, but they are restaurants with tables and a bar.
  assert.deepEqual(kinds([['Taverna', 'pizza;italian;grill', 'restaurant'], ['Kolm Tilli', 'pizza;fusion', 'restaurant'], ['Werner', undefined, 'restaurant'], ['Balkan', 'kebab', 'restaurant'], ['Vaga Mama', 'asian', 'restaurant']]), Array(5).fill('restaurant'))
  const count = (kind) => SHOPS.filter((shop) => shop[2] === kind).length
  assert.ok(count('fast') > 15 && count('pizza') > 10 && count('sushi') > 4 && count('kebab') > 5 && count('wok') > 1)
})

test('cosmetics, pizza, kebab and wok have rooms of their own', () => {
  const rooms = [...kindTable().match(/ROOMS\[ \d+ \] = .*/)[0].matchAll(/vec4\( ([^)]*) \)/g)].map(([, list]) => list.split(', ').map(Number))
  const at = (kind) => rooms[SHOP_KINDS.indexOf(kind) + 1]
  for (const kind of ['beauty', 'pizza', 'kebab', 'wok']) assert.deepEqual(at(kind), [...roomCell(`middle-${kind}`), ...roomCell(`back-${kind}`)])
  assert.equal(kindOf({ shop: 'chemist', name: 'Tradehouse' }), 'beauty')
  assert.equal(kindOf({ amenity: 'pharmacy' }), 'pharmacy')
  assert.equal(kindOf({ highway: 'residential' }), undefined)
})

test('opening hours become lines in Estonian, and hours that are not plain give none', () => {
  assert.deepEqual(hoursOf('Mo-Fr 10:00-18:00; Sa 10:00-16:00'), ['E–R 10–18', 'L 10–16'])
  assert.deepEqual(hoursOf('Mo-Th,Su 10:00-24:00; Fr-Sa 10:00-02:00'), ['E–N 10–24', 'R–L 10–2', 'P 10–24'])
  assert.deepEqual(hoursOf('Mo-We 11:30-22:00, Th 11:30-23:00, Fr,Sa 13:00-01:00; Su off'), ['E–K 11:30–22', 'N 11:30–23', 'R–L 13–1', 'P suletud'])
  assert.deepEqual(hoursOf('Su-We 11:30-01:00'), ['E–K 11:30–1', 'P 11:30–1'])
  assert.deepEqual(hoursOf('10:00-22:00'), ['E–P 10–22'])
  for (const other of ['We-Sa 19:00+', '24/7', 'Mo-Fr 10:00-18:00; PH off', 'by appointment']) assert.equal(hoursOf(other), null)
})
