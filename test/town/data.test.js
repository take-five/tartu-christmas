import test from 'node:test'
import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { index, read } from './town.js'

const folder = new URL('../../public/town/', import.meta.url)
const size = (name) => statSync(new URL(name, folder)).size
const files = readdirSync(folder).filter((f) => f !== 'paths')
const streets = read('streets')
const { patterns } = read('buses')
const MB = 1e6

test('the files of the town fit one upload, and the start needs few of them', () => {
  assert.ok(files.length + readdirSync(new URL('paths/', folder)).length < 200)
  assert.ok(files.every((f) => f.endsWith('.json') && size(f) < 2 ** 25))
  assert.ok(files.reduce((sum, f) => sum + size(f), 0) < 40 * MB)
  for (const [cx, cz] of index.chunks) assert.ok(files.includes(`${cx}_${cz}.json`))
  const start = ['index', '0_0', '-1_0', '0_-1', '-1_-1'].reduce((sum, f) => sum + size(`${f}.json`), 0)
  assert.ok(start < 1.5 * MB, `${start}`)
})

test('almost all streets are one connected graph', () => {
  const root = streets.nodes.map((_, i) => i)
  const find = (i) => {
    while (root[i] !== i) i = root[i] = root[root[i]]
    return i
  }
  for (const { a = 0, b = 0 } of streets.edges) root[find(a)] = find(b)
  const counts = new Map()
  for (const { a = 0 } of streets.edges) counts.set(find(a), (counts.get(find(a)) ?? 0) + 1)
  assert.ok(Math.max(...counts.values()) > 0.97 * streets.edges.length)
})

test('every bus line drives along joined streets, in the allowed direction, and passes its stops', () => {
  const wrong = []
  for (const { line, to, path, length, stops } of patterns) {
    const ends = path.map((step) => {
      const { a = 0, b = 0, oneway } = streets.edges[Math.abs(step) - 1]
      if (step < 0 && oneway) wrong.push(`${line} ${to}: against way ${streets.edges[-step - 1].way}`)
      return step > 0 ? [a, b] : [b, a]
    })
    ends.forEach(([a], i) => i && ends[i - 1][1] !== a && wrong.push(`${line} ${to}: break at ${i}`))
    stops.forEach(({ at }, i) => (at < 0 || at > length + 1 || (i && at < stops[i - 1].at)) && wrong.push(`${line} ${to}: stop ${i}`))
  }
  assert.deepEqual(wrong, [])
  const lines = new Set(patterns.map((p) => p.line))
  for (const line of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12', '13', '21', '22', '31', '69']) assert.ok(lines.has(line), line)
})

test('houses that were finished after the laser scan have the height of the building registry', () => {
  const { houses } = JSON.parse(readFileSync(new URL('../../tools/town/registry.json', import.meta.url)))
  const shown = new Map(index.chunks.flatMap(([cx, cz]) => read(`${cx}_${cz}`).houses ?? []).map(([id, , , height]) => [id, height / 10]))
  const recent = Object.entries(houses).filter(([id, { year }]) => year > 2020 && shown.has(Number(id)))
  assert.ok(recent.length > 25)
  assert.deepEqual(recent.filter(([id, { height }]) => shown.get(Number(id)) < 0.8 * height), [])
  assert.equal(shown.get(8130510), 26.7)
  assert.equal(shown.get(711343), 2.9, 'the shed at Kuu 39a, where the map has 17 m')
})
