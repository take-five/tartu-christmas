import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { packed } from '../../src/city/facts.js'
import { problemsOf } from '../../src/city/streets/format.js'
import { loadCity } from '../centre.js'
import { joinTown } from '../../src/town/wholeCity.js'
import { loadAround, readStreets } from '../../tools/streets/pack.mjs'

const city = joinTown(loadCity(), JSON.parse(readFileSync(new URL('../../public/town/index.json', import.meta.url))))
const line = [[-25, -82], [-28, -92]]
const problems = (more) => problemsOf({ name: 'Rüütli', lines: { street: line }, ...more }, city)

test('a possible street has no problems', () => {
  assert.deepEqual(problems({
    sources: { photo: 'a link' },
    paving: [{ kind: 'red', line: 'street', from: -2, to: 3, source: 'photo' }, { kind: 'flags', corners: [[0, 0], [1, 0], [1, 1], [0, 1]], source: 'guess' }],
    swept: [{ line: 'street', from: -2, to: 3, bare: 0.9 }],
    things: [{ kind: 'manhole', at: [-26, -86] }, { kind: 'bollard', at: [-26, -86] }],
  }), [])
})

test('impossible data gives one clear message', () => {
  const cases = [
    [{ paving: [{ kind: 'gold', line: 'street', from: 0, to: 1 }] }, /^paving\[0\]\.kind is "gold", and it must be one of brown, red/],
    [{ paving: [{ kind: 'red', line: 'road', from: 0, to: 1 }] }, /^paving\[0\] is beside the line "road", which is not in lines$/],
    [{ paving: [{ kind: 'red', line: 'street', from: 2, to: 1 }] }, /^paving\[0\] goes from 2 to 1 m, and the first number must be the smaller one$/],
    [{ paving: [{ kind: 'red', corners: [[0, 0], [1, 1]] }] }, /^paving\[0\]\.corners has 2 places, and it must have 4$/],
    [{ paving: [{ kind: 'red', line: 'street', corners: [[0, 0], [1, 0], [1, 1], [0, 1]] }] }, /has corners and a line/],
    [{ swept: [{ line: 'street', from: 0, to: 1, bare: 2 }] }, /^swept\[0\]\.bare is 2, and it must be a number from 0 to 1$/],
    [{ walls: [{ line: [[0, 0], [10, 0]], height: 3, colour: '#ffffff', gate: { x: 9.5, w: 2, h: 2 } }] }, /^walls\[0\]\.gate ends beyond the wall, which is 10\.0 m long$/],
    [{ walls: [{ line: [[0, 0], [10, 0]], height: 3, colour: '#ffffff', arches: [{ x: 2, y: 1, w: 1, h: 1.5 }] }] }, /^walls\[0\]\.arches\[0\] reaches the top of the wall$/],
    [{ walls: [{ line: [[0, 0], [10, 0]], height: 3, colour: '#ffffff', gate: { x: 5, w: 2, h: 2, arch: true } }] }, /^walls\[0\]\.gate reaches the top of the wall$/],
    [{ hedges: [{ line: [[-26, -86]], height: 1 }] }, /^hedges\[0\]\.line needs at least 2 places$/],
    [{ things: [{ kind: 'bollard', at: [-26, -86], source: 'photo' }] }, /has the source "photo", which is not in sources/],
    [{ things: [{ kind: 'bollard', at: [-38, -86] }] }, /^things\[0\] \(bollard\) at -38,-86 is inside a house$/],
    [{ things: [{ kind: 'bollard', at: [-26, -86] }, { kind: 'planter', at: [-26, -86.3] }] }, /^things\[1\] \(planter\) and things\[0\] \(bollard\) stand in each other$/],
    [{ things: [{ kind: 'bicycleStand', at: [-46.9, -7.4], facing: 250 }] }, /faces 85 degrees away from the wall beside it/],
    [{ cleared: [{ ring: [[-26, -86], [-26, -87], [-25, -87]] }] }, /^cleared\[0\] has no tree and no bench of the map in it$/],
    [{ things: [{ kind: 'letterRack', at: [-26, -86] }] }, /^things\[0\] \(letterRack\) needs its letters in "text"$/],
    [{ leafy: [{ at: [-26, -86] }] }, /^leafy\[0\] at -26,-86 is more than 1\.5 m from every spruce of the map$/],
    [{ things: [{ kind: 'roadSign', at: [-26, -86] }] }, /needs the names of its plates in "sign"/],
    [{ gone: [{ at: [-26, -86] }] }, /^gone\[0\] at -26,-86 is more than 1\.5 m from every wall and fence of the map$/],
    [{ fences: [{ line: [[-26, -86]], height: 1 }] }, /^fences\[0\]\.line needs at least 2 places$/],
    [{ things: [{ kind: 'cableLamp', at: [-26, -86] }] }, /needs the place of its other end/],
    [{ things: [{ kind: 'cableLamp', at: [-31.5, -84.5], to: [-26, -86] }] }, /ends at -26,-86, away from every wall/],
  ]
  for (const [more, message] of cases) {
    const found = problems(more)
    assert.equal(found.length, 1, `${message}: ${found.join('\n')}`)
    assert.match(found[0], message)
  }
})

test('a street outside the centre is checked against the houses of the town', () => {
  const inside = { name: 'Raatuse', things: [{ kind: 'bollard', at: [708, -303] }] }
  loadAround(city, inside)
  assert.deepEqual(problemsOf(inside, city), ['things[0] (bollard) at 708,-303 is inside a house'])
  assert.deepEqual(problemsOf({ name: 'Raatuse', things: [{ kind: 'bollard', at: [700.5, -308] }] }, city), [])
})

test('all files in data/streets are possible, and public/streets.json has them. Run node tools/streets/pack.mjs after a change', () => {
  const files = readStreets()
  for (const { file, street } of files) {
    loadAround(city, street)
    assert.deepEqual(problemsOf(street, city), [], file)
  }
  assert.deepEqual(JSON.parse(readFileSync(new URL('../../public/streets.json', import.meta.url))), files.map(({ street }) => packed(street)))
})
