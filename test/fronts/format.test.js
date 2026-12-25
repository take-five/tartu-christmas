import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { cells } from '../../src/city/fronts/cells.js'
import { packed } from '../../src/city/facts.js'
import { problemsOf, textsOf } from '../../src/city/fronts/format.js'
import { loadCity, measureHouse, readFronts } from '../../tools/fronts/houses.mjs'

// A wall of 10 m by 8 m, and a wall against another house.
const wall = (ringPoint, more) => ({ ringPoint, length: 10, shared: false, eaves: [8], soil: -0.2, ...more })
const house = { id: 7, address: 'Uus 1', measured: false, walls: [wall(3), wall(5, { shared: true }), wall(0, { eaves: [8, 5] })] }
const row = { x: [2, 5], y: 1, w: 1, h: 2 }
const problems = (first, more, real = house) => problemsOf({ id: 7, address: 'Uus 1', walls: [{ ringPoint: 3, length: 10, ...first }], ...more }, real)

test('a possible house has no problems', () => {
  assert.deepEqual(problems({ source: 'photo', windows: [row, { ...row, y: 4, source: 'guess' }], doors: [{ x: 8, y: 0, w: 1.2, h: 2.4, awning: '#24408f' }] }, { sources: { photo: 'a link' } }), [])
  assert.deepEqual(problemsOf({ id: 7, address: 'Uus 1' }, house), [])
  // The street can be higher than the base of the house.
  const high = { ...house, walls: [wall(3, { soil: 2 })] }
  assert.deepEqual(problems({ pipes: [1], gable: { x: 5, w: 4, rise: 1 }, dormers: [{ kind: 'eye', x: [5], w: 1, h: 0.5 }] }, {}, high), [])
})

test('impossible data gives one clear message', () => {
  const cases = [
    [{ windows: [{ ...row, x: [9.8] }] }, /^walls\[0\]\.windows\[0\] at 9\.8 m goes from 9\.30 to 10\.30 m along a wall of 10\.00 m$/],
    [{ windows: [{ ...row, y: 6.5 }] }, /ends at 8\.50 m, above the wall, which is 8\.00 m high/, 2],
    [{ windows: [{ ...row, x: [2], arch: true, y: 5.8 }] }, /ends at 8\.30 m, above the wall/],
    [{ windows: [{ ...row, x: [2], y: -2 }] }, /starts at -2\.00 m, and the lowest ground at this wall is at -0\.20 m/],
    [{ windows: [{ ...row, x: [2, 2.6] }] }, /windows\[0\] at 2 m and windows\[0\] at 2\.6 m lie over each other/],
    [{ windows: [{ ...row, x: [2] }], doors: [{ x: 2.5, y: 0, w: 1, h: 2 }] }, /windows\[0\] at 2 m and doors\[0\] lie over each other/],
    [{ ringPoint: 4 }, /no wall has its left end at ring point 4\. The ring points of this house are 3, 5, 0/],
    [{ ringPoint: 5 }, /wall 5 stands against another house/],
    [{ ringPoint: 0 }, /wall 0 has parts of different height \(8\.0, 5\.0 m\)/],
    [{ length: 12 }, /wall 3 is 10\.0 m long on the map, and the file says 12 m/],
    [{ colour: 'red' }, /walls\[0\]\.colour is "red", and it must be a colour such as #c26a55/],
    [{ windows: [{ ...row, kind: 'round' }] }, /windows\[0\]\.kind is "round", and it must be one of sash, shop, blind/],
    [{ windows: [{ x: [2], y: 1, w: 1 }] }, /windows\[0\]\.h is missing/],
    [{ windos: [] }, /walls\[0\]\.windos is an unknown field/],
    [{ windows: [{ ...row, x: { from: 2, to: 8 } }] }, /windows\[0\]\.x\.count is missing/],
    [{ windows: [{ ...row, x: { from: 1, to: 9.9, count: 4 } }] }, /windows\[0\] at 9\.9 m goes from 9\.40 to 10\.40 m/],
    [{ 'length!': 1 }, /walls\[0\]\.length! is an unknown field/],
    [{ source: 'photo' }, /walls\[0\] has the source "photo", which is not in sources/],
    [{ parts: [{ from: 0, to: 4 }, { from: 5, to: 10 }] }, /walls\[0\]\.parts\[1\] starts at 5 m, and the part before it ends at 4 m/],
    [{ parts: [{ from: 0, to: 9 }] }, /parts end at 9 m along a wall of 10\.00 m/],
    [{ parts: [{ from: 0, to: 4, windows: [{ ...row, x: [4.2] }] }, { from: 4, to: 10 }] }, /parts\[0\]\.windows\[0\] at 4\.2 m goes from 3\.70 to 4\.70 m along a part from 0\.00 to 4\.00 m/],
    [{ windows: [], parts: [{ from: 0, to: 10 }] }, /walls\[0\]\.windows belongs into one of the parts/],
    [{ windows: [{ ...row, x: [2], arch: 6 }] }, /ends at 9\.00 m, above the wall/],
    [{ dormers: [{ x: [9.8], w: 1, h: 1, kind: 'eye' }] }, /dormers\[0\] at 9\.8 m goes from 9\.30 to 10\.30 m/],
    [{ mansard: { colour: '#112233' } }, /mansard needs a measured roof/],
    [{ windows: [{ ...row, behind: 'bank' }] }, /windows\[0\]\.behind is "bank", and it must be one of office/],
    [{ bays: [{ x: 9, w: 3, d: 1, y: 3, h: 3 }] }, /bays\[0\] goes from 7\.50 to 10\.50 m/],
    [{ tower: { x: 10.5, w: 3, d: 3, h: 2, roof: 2 } }, /tower goes from 10\.50 to 10\.50 m/],
    [{ turret: { x: 10.5, w: 3, y: 3, h: 2, roof: 2 } }, /turret goes from 10\.50 to 10\.50 m/],
    [{ canopies: [{ x: 5, y: 8.5, w: 2, d: 1, colour: '#112233' }] }, /canopies\[0\] ends at 8\.50 m, above the wall/],
    [{ mural: { x: 5, y: 1, w: 11, h: 5 } }, /mural goes from -0\.50 to 10\.50 m/],
    [{ zones: [{ to: 3, colour: '#ffffff' }, { to: 2, colour: '#ffffff' }] }, /zones\[1\] ends at 2 m, below the zone before it/],
  ]
  for (const [first, message, count = 1] of cases) {
    const found = problems(first)
    assert.equal(found.length, count, found.join('\n') || String(message))
    for (const text of found) assert.match(text, message)
  }
  assert.deepEqual(problems({}, { walls: [{ ringPoint: 3, length: 10 }, { ringPoint: 3, length: 10 }] }), ['walls[1]: wall 3 is described twice'])
  assert.deepEqual(problems({}, { address: 'Uus 2' }), ['the address is Uus 2, and the map says Uus 1'])
  assert.deepEqual(problems({}, { roof: { eave: 9 } }, { ...house, measured: true }), ['roof.eave has no effect, because the roof of this house comes from survey data'])
  assert.deepEqual(problems({}, {}, null), ['the map has no ordinary house with the id 7'])
})

test('a painting can reach into the gable, but not above its roof', () => {
  const tops = [{ s0: 0, s1: 5, y0: 8, y1: 11 }, { s0: 5, s1: 10, y0: 11, y1: 8 }]
  const real = { ...house, measured: true, walls: [wall(3, { tops })] }
  const painted = (top) => problems({ painting: [{ colour: '#112233', points: [[1, 1], [9, 1], top] }] }, {}, real)
  assert.deepEqual(painted([5, 10.9]), [])
  assert.match(painted([2, 10.9])[0], /painting\[0\] ends at 10\.90 m, above the wall, which is 9\.20 m high/)
  assert.match(painted([10.5, 3])[0], /painting\[0\] goes from 10\.50 to 10\.50 m/)
})

test('a wall with parts of different height is possible when each part has its own entry', () => {
  const tops = [{ s0: 0, s1: 4, y0: 5, y1: 5 }, { s0: 4, s1: 10, y0: 8, y1: 9 }]
  const real = { ...house, measured: true, walls: [wall(3, { eaves: [5, 8], tops })] }
  // `s` grows from the right end of the wall, so the high part is on the left.
  const high = { ...row, x: [2], y: 5.9 }
  assert.deepEqual(problems({ parts: [{ from: 0, to: 6, windows: [high] }, { from: 6, to: 10 }] }, {}, real), [])
  assert.match(problems({ parts: [{ from: 0, to: 6 }, { from: 6, to: 10, windows: [{ ...high, x: [8] }] }] }, {}, real)[0], /above the wall, which is 5\.00 m high/)
})

test('openings that no straight cut can part are refused', () => {
  // Four openings around a middle, each in the way of the next one.
  const pinwheel = [{ x: [2], y: 1, w: 3, h: 1 }, { x: [4.5], y: 1, w: 1, h: 3 }, { x: [3.5], y: 4.5, w: 3, h: 1 }, { x: [1], y: 2.5, w: 1, h: 3 }]
  assert.deepEqual(problems({ windows: pinwheel }), ['walls[0]: straight cuts cannot part the openings. Move or leave out one of them'])
})

test('the cells cover the wall once, and each has its own opening', () => {
  const openings = [[2, 1], [5, 1], [8, 0], [2, 4], [5, 4], [8, 4.4]].map(([s, y]) => ({ s, y, w: 1, h: 2 }))
  const found = cells({ s0: 0, s1: 10, y0: -1, y1: 8 }, openings)
  assert.deepEqual(new Set(found.map((c) => c.o)), new Set(openings))
  assert.ok(Math.abs(found.reduce((sum, c) => sum + (c.s1 - c.s0) * (c.y1 - c.y0), 0) - 90) < 1e-9)
  for (const { s0, s1, y0, y1, o } of found) assert.ok(s0 <= o.s - 0.5 && s1 >= o.s + 0.5 && y0 <= o.y && y1 >= o.y + 2)
  assert.deepEqual(cells({ s0: 0, s1: 10, y0: 0, y1: 8 }, []), [{ s0: 0, s1: 10, y0: 0, y1: 8, o: undefined }])
})

test('the page does not load notes, and each sign text is there once', () => {
  assert.deepEqual(packed({ id: 7, address: 'Uus 1', sources: { a: 'b' }, walls: [{ ringPoint: 0, length: 10, source: 'a', pipes: [1] }] }), { id: 7, walls: [{ ringPoint: 0, pipes: [1] }] })
  assert.deepEqual(textsOf([{ walls: [{ signs: [{ text: 'B' }, { text: 'A' }] }] }, { walls: [{ signs: [{ text: 'B' }] }, {}] }, {}]), ['A', 'B'])
  assert.deepEqual(textsOf([{ walls: [{ signs: [{ text: 'B' }], doors: [{ hours: ['L 10–16', 'E–R 9:00–18'] }, {}] }] }]), ['B', 'E–R 9:00–18', 'L 10–16'])
})

test('all files in data/fronts are possible, and public/fronts.json has them. Run node tools/fronts/pack.mjs after a change', () => {
  const files = readFronts()
  const city = loadCity()
  assert.ok(files.length >= 6)
  for (const { file, front } of files) {
    assert.equal(file, `${front.id}.json`)
    assert.deepEqual(problemsOf(front, measureHouse(city, front.id, front)), [], file)
  }
  const page = JSON.parse(readFileSync(new URL('../../public/fronts.json', import.meta.url)))
  assert.deepEqual(page, Object.fromEntries(files.map(({ front }) => [front.id, packed(front)])))
})
