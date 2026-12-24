import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { SHEET, cellOf, garments, ids } from '../../tools/people/cells.mjs'

const read = (path) => JSON.parse(readFileSync(new URL(`../../${path}`, import.meta.url)))
const people = read('tools/people/people.json')
const coats = read('tools/people/coats.json')
const { characters } = read('public/people/manifest.json')

test('the list for building has each published person, in the order of their cells in the sheet of clothes', () => {
  assert.deepEqual(ids, characters.map(({ id }) => id))
  assert.deepEqual(ids.map((id) => people[id].avatar), characters.map(({ face }) => face))
})

test('each coat has a source with a licence, and a credit', () => {
  const credits = readFileSync(new URL('../../public/people/CREDITS.md', import.meta.url), 'utf8')
  assert.deepEqual([...garments].sort(), Object.keys(coats).sort())
  for (const { file, licence } of Object.values(coats)) {
    assert.equal(licence, 'CC BY 4.0')
    assert.ok(credits.includes(file.match(/([0-9a-f]{32})\.glb$/)[1]), file)
  }
})

test('no two pictures share a cell of the sheet', () => {
  const cells = [...garments.map((garment) => cellOf('coat', null, { garment })), ...['hat', 'scarf', 'bag'].map((name) => cellOf(name)), ...ids.map((id) => cellOf('shoes', id))]
  assert.equal(new Set(cells.map(String)).size, cells.length)
  for (const [x, y, size] of cells) assert.ok(x + size <= SHEET[0] && y + size <= SHEET[1])
})
