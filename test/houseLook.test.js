import test from 'node:test'
import assert from 'node:assert/strict'
import { REGISTRY } from '../src/data/registry.js'
import { lookOf } from '../src/city/houseLook.js'
import { GLYPHS } from '../src/city/facade/labels.js'
import { SURFACE } from '../src/city/wallSurfaces.js'
import { rng } from '../src/random.js'
import { loadCity } from './centre.js'

const { buildings } = loadCity()
const looks = buildings.map((b) => ({ b, look: lookOf(b, rng(b.id)) }))
const named = (street, number) => looks.find(({ b }) => b.street === street && b.number === number).look

test('the registry decides the finish of the walls', () => {
  const [boards, bricks] = [[SURFACE.boards, SURFACE.uprightBoards], [SURFACE.brick, SURFACE.paintedBrick]]
  let checked = 0
  for (const { b, look } of looks) {
    const { finish } = REGISTRY[b.id] ?? {}
    if (finish !== 'wood' && finish !== 'brick') continue
    assert.ok((finish === 'wood' ? boards : bricks).includes(look.surface), `building ${b.id}`)
    checked++
  }
  assert.ok(checked > 150)
})

test('a photo decides the colour of a house', () => {
  assert.equal(named('Lutsu', '7').wall, '#93b683')
  assert.equal(named('Rüütli', '21').wall, '#d98f8a')
  assert.equal(named('Lai', '24').shutters, '#8e2f33')
})

test('neighbouring streets have many colours and all surfaces are used', () => {
  assert.ok(new Set(looks.map(({ look }) => look.wall)).size > 30)
  const used = new Set(looks.flatMap(({ look }) => [look.surface, look.plinthSurface]))
  assert.deepEqual([...used].sort(), Object.values(SURFACE).sort())
})

test('a house looks the same each time', () => {
  for (const { b, look } of looks) assert.deepEqual(lookOf(b, rng(b.id)), look)
})

test('the text sheet has every character of the house numbers', () => {
  const missing = new Set(buildings.flatMap((b) => [...(b.number ?? '')]).filter((c) => !GLYPHS.includes(c)))
  assert.deepEqual([...missing], [])
})
