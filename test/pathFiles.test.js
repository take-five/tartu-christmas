import test from 'node:test'
import assert from 'node:assert/strict'
import { connect, Network } from '../src/people/network.js'
import { PathFiles } from '../src/people/PathFiles.js'
import { pack, unpack } from '../src/people/pathFormat.js'
import { weld } from '../src/people/weld.js'
import { CHUNK } from '../src/town/Chunk.js'

const terrain = { walk: (x, z, fromY) => (fromY > 4 && x > 50 ? 5 : 1) }
const piece = (line, more = {}) => ({ kind: 'footway', crowd: 0.25, y: 1, left: '444', right: '4z0', line, ...more })
const pieces = [piece([[0, 0], [10.5, -3.2]]), piece([[60, 4], [70, 4], [80.1, 9]], { kind: 'residential', y: 5, crowd: 2 })]
const ticks = () => new Promise((done) => setTimeout(done))

test('a file gives back the paths that were packed, with the height of those on a bridge', () => {
  assert.deepEqual(unpack(JSON.parse(JSON.stringify(pack(pieces, terrain))), terrain), pieces)
})

test('lines meet where the map lost their common point, but a bridge does not meet a path below it', () => {
  const lines = [{ line: [[0, 0], [100, 0]] }, { line: [[50, 40], [50, 0.1]] }, { line: [[20, -10], [20, 10]] }, { line: [[70, -10], [70, 10]], bridge: true }, { line: [[100.1, 0.1], [150, 0]] }]
  const [street, side, cross, bridge, next] = weld(lines).map(({ line }) => line)
  assert.deepEqual(street.slice(0, 3), [[0, 0], [20, 0], [50, 0.1]])
  assert.deepEqual(side, [[50, 40], [50, 0.1]])
  assert.deepEqual(cross, [[20, -10], [20, 0], [20, 10]])
  assert.deepEqual(bridge, [[70, -10], [70, 10]])
  assert.deepEqual(next[0], street[3])
})

test('a network forgets the paths of a group, and the others stay', () => {
  const network = connect([pieces[0]])
  network.add('more', [piece([[10.5, -3.2], [20, 0]])])
  assert.equal(network.exits('105,-32').length, 2)
  network.remove('more')
  assert.equal(network.exits('105,-32').length, 1)
  assert.deepEqual(network.exits('200,0'), [])
  assert.equal(network.edges.length, 1)
})

function create({ read = async () => ({ '0,0': pack(pieces, terrain) }), chunks = new Map([['0,0', {}]]) } = {}) {
  const network = new Network()
  const asked = []
  const clock = { now: 0 }
  const files = new PathFiles({ network, terrain, town: { exists: new Set(['0,0', '1,0']), chunks }, now: () => clock.now, read: (name) => { asked.push(name); return read(name) } })
  return { network, files, asked, clock }
}

test('paths load near the player and are given up far away', async () => {
  const { network, files, asked } = create()
  files.follow(100, 100)
  assert.equal(files.isReady(100, 100), false)
  await ticks()
  files.follow(100, 100)
  assert.deepEqual(asked, ['0_0'])
  assert.equal(network.edges.length, 2)
  assert.equal(files.isReady(100, 100), true)
  files.follow(CHUNK * 4, 0)
  assert.equal(network.edges.length, 0)
})

test('paths wait for the ground below them', async () => {
  const chunks = new Map()
  const { network, files } = create({ chunks })
  files.follow(100, 100)
  await ticks()
  files.follow(100, 100)
  assert.equal(network.edges.length, 0)
  assert.equal(files.isReady(100, 100), false)
  chunks.set('0,0', {})
  files.follow(100, 100)
  assert.equal(network.edges.length, 2)
})

test('a chunk without paths counts as ready', async () => {
  const { files } = create({ read: async () => ({}) })
  files.follow(100, 100)
  await ticks()
  files.follow(100, 100)
  assert.equal(files.isReady(100, 100), true)
})

test('a missing file does not stop the others, and is asked for again later', async (t) => {
  t.mock.method(console, 'warn', () => {})
  const { network, files, asked, clock } = create({ read: async () => { throw new Error('gone') } })
  files.follow(100, 100)
  await ticks()
  files.follow(100, 100)
  assert.equal(network.edges.length, 0)
  assert.equal(asked.length, 1)
  clock.now = 1
  assert.equal(files.isReady(100, 100), true, 'the player is not left without anybody')
  clock.now = 6000
  files.follow(100, 100)
  assert.equal(asked.length, 2)
})
