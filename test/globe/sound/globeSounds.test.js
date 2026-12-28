import test from 'node:test'
import assert from 'node:assert/strict'
import { fakeContext, fakeSounds } from '../../sound/fakeAudio.js'
import { FELT_SCENES } from '../../../src/globe/felt/scenes.js'
import { globeSounds } from '../../../src/globe/sound/globeSounds.js'
import { CHOIR, FIDDLE } from '../../../src/globe/sound/pieces.js'
import { LAYERS } from '../../../src/globe/sound/turn.js'
import { STAGES } from '../../../src/globe/wake/stages.js'
import { Wake } from '../../../src/globe/wake/Wake.js'
import { Performance } from '../../../src/scenes/music/Performance.js'
import { SCENES } from '../../../src/scenes/groups/groups.js'
import { rng } from '../../../src/random.js'
import { Mixer } from '../../../src/sound/Mixer.js'
import { Sound } from '../../../src/sound/Sound.js'
import { place } from '../../../src/square/layout.js'
import { CITY } from '../../../src/stage.js'

const nothing = { near: () => [], at: () => [] }
const city = { terrain: { ground: () => 0, water: () => true, level: 0 }, buildingLookup: nothing, roadLookup: nothing, decks: [], stairs: [], roofTop: () => 0 }
const [x, z] = place(26, -7)
const walker = { x, y: 1.7, z, yaw: 0, floor: 0, stride: 0, speed: { x: 0, z: 0 }, free: false, seat: null }
const person = (id, age, at, more) => ({ x: x + at, y: 0, z, kind: 'stand', character: { id, age }, ...more })
const people = [person('m1', 'adult', 2), person('c1', 'child', 3), { ...person('m7', 'adult', -2), character: { id: 'm3', age: 'adult', figure: 'bear' } }]
const concert = (piece) => Object.assign(new Performance(piece, { near: 9, reach: 85, loudness: 0.4 }, { random: rng(1), first: [1, 1], pause: [30, 30] }), { x: x + 5, y: 1.6, z })

/** Runs a world for some seconds as the page does. */
function listen(world, { seconds, isStill = () => false, wake, concerts = [], context = fakeContext(), sounds = fakeSounds(), dt = 0.1 }) {
  const mixer = new Mixer(context, sounds, city, { createParts: world.createParts, isStill })
  for (let t = 0; t < seconds; t += dt) {
    context.currentTime = t
    wake?.update(dt)
    for (const one of concerts) one.update(dt)
    mixer.update(dt, { walker, people: () => people.filter((p) => !isStill(p.x, p.z)), vehicles: () => [], concerts: () => concerts, time: () => t })
  }
  return { context, sounds, mixer, names: new Set(context.started.map(({ buffer }) => buffer.name)) }
}
const IDS = STAGES.map(({ id }) => id)
const before = (id) => JSON.stringify(IDS.slice(0, IDS.indexOf(id)))
const store = (value = null) => ({ read: () => value, write(next) { value = next } })
const globe = (value, more) => {
  const wake = new Wake(store(value))
  return { wake, ...listen(globeSounds(wake), { wake, isStill: (px, pz) => !wake.isAwake(px, pz), ...more }) }
}

test('the globe plays no speech, no recording of music and no road, and fetches no file', () => {
  const asked = []
  globalThis.fetch = (file) => { asked.push(file); return Promise.reject(new Error('no file')) }
  const { sounds } = globe(JSON.stringify(IDS), { seconds: 200, concerts: [concert(CHOIR), concert(FIDDLE)] })
  const { leftOut } = globeSounds(new Wake(store()))
  assert.ok(leftOut.includes('murmur') && leftOut.includes('murmur2'))
  assert.deepEqual([...sounds.asked].filter((name) => leftOut.includes(name)), [])
  assert.deepEqual(asked.filter((file) => /music/.test(file)), [])
  delete globalThis.fetch
})

test('the choir and the fiddler of the globe have no recording, and those of the city keep theirs', () => {
  const pieces = (scenes) => ['choir', 'musician'].map((id) => scenes.find((one) => one.id === id).piece)
  assert.deepEqual(pieces(FELT_SCENES), [CHOIR, FIDDLE])
  assert.deepEqual(pieces(SCENES), ['rose', 'bourree'])
  assert.equal(concert(CHOIR).file, null)
  assert.equal(concert('rose').file, 'music/rose.mp4')
})

test('the city plays the same parts as before, with the murmur of the people and of the rooms', () => {
  const { mixer, sounds } = listen(CITY.sounds, { seconds: 1 })
  assert.deepEqual(mixer.parts.map((part) => part.constructor.name), ['Crowd', 'Air', 'Music', 'Bell', 'Sleds', 'Carriage', 'Snow', 'Vehicles', 'Concerts'])
  assert.ok(sounds.asked.has('murmur') && sounds.asked.has('murmur2'))
  assert.equal(sounds.asked.has('tine68'), false)
})

test('the frozen town has single notes, cold air and ice, but no tune, no voice and no fire', () => {
  const { names, context } = globe(null, { seconds: 120 })
  assert.ok(names.has('coldAir') && [...names].some((name) => /^ice/.test(name)))
  const tines = context.started.filter(({ buffer }) => /^tine/.test(buffer.name))
  assert.ok(tines.length >= 8 && tines.length < 40, `${tines.length} notes`)
  for (const name of names) assert.doesNotMatch(name, /^(winding|celesta|string|smallBell|pad|small\d|large|bear|timber|stroke)/)
})

test('each wave plays its own sounds, and a press while the audio stands still plays nothing', () => {
  const heard = (id, kept = before(id), context = fakeContext()) => {
    const wake = new Wake(store(kept))
    const mixer = new Mixer(context, fakeSounds(), city, { createParts: globeSounds(wake).createParts })
    // The air and the clockwork start with the page.
    const quiet = context.started.length
    wake.ring(STAGES.find((stage) => stage.id === id))
    assert.ok(mixer.parts.length > 0)
    return context.started.slice(quiet).map(({ buffer, when }) => `${buffer.name}@${when.toFixed(2)}`).sort().join(' ')
  }
  const all = IDS.map((id) => heard(id))
  assert.equal(new Set(all).size, IDS.length)
  assert.match(all[IDS.indexOf('square')], /townBell/)
  assert.match(all.at(-1), /greatBell/)
  all.slice(0, -1).forEach((names) => assert.doesNotMatch(names, /greatBell/))
  const alone = heard('ruins', null)
  assert.match(alone, /greatBell/)
  assert.doesNotMatch(alone, /townBell/, 'the bells of the town answer only in the finale')
  for (const id of IDS) assert.equal(heard(id, before(id), Object.assign(fakeContext(), { state: 'suspended' })), '')
})

test('the tune starts only after the wave of the lantern', () => {
  const wake = new Wake(store())
  wake.ring(STAGES[0])
  const { context } = listen(globeSounds(wake), { wake, seconds: 40, isStill: () => false })
  const starts = context.started.filter(({ buffer }) => /^(winding|tine)/.test(buffer.name)).map(({ when }) => when)
  assert.ok(Math.min(...starts) > 7 && Math.min(...starts) < 11, `${Math.min(...starts)}`)
})

test('the instruments come one after another, for the stages of today and for a shorter list', () => {
  const instruments = { celesta: 'celesta', strings: 'string', bells: 'smallBell', pad: 'pad' }
  const stages = ['square', 'river', 'market', 'rest'].map((id) => ({ id }))
  const count = (awake) => {
    const wake = { stages, has: ({ id }) => awake.includes(id), time: null, on() {}, isAwake: () => true }
    // Without lamps near the player only the music has small bells.
    const { names } = listen({ createParts: (parts, town) => globeSounds(wake).createParts(parts, town).filter(({ constructor }) => constructor.name === 'MusicBox') }, { seconds: 60 })
    return LAYERS.filter((layer) => [...names].some((name) => name.replace(/\d+$/, '') === (instruments[layer] ?? 'tine'))).length
  }
  const counts = [1, 2, 3, 4].map((n) => count(stages.slice(0, n).map(({ id }) => id)))
  assert.equal(counts[0], 1)
  counts.forEach((n, i) => assert.ok(i === 0 || n > counts[i - 1], counts.join()))
  assert.equal(counts.at(-1), LAYERS.length)
  const layersOf = (kept) => globe(JSON.stringify(kept), { seconds: 60 }).mixer.parts.find(({ layers }) => layers).layers
  assert.deepEqual(IDS.map((_, i) => layersOf(IDS.slice(0, i + 1))), [1, 1, 2, 2, 3, 3, 4, 4, 5])
})

test('the music box rests while the choir sings, and comes back later', () => {
  const song = concert(CHOIR)
  const { context } = globe(before('ruutli'), { seconds: 90, concerts: [song] })
  const times = (name) => context.started.filter(({ buffer }) => buffer.name.startsWith(name)).map(({ when }) => when)
  const [from, to] = [Math.min(...times('pipe')), Math.max(...times('pipe').filter((t) => t < CHOIR.seconds + 5))]
  assert.ok(to - from > 25)
  assert.deepEqual(times('winding').filter((t) => t > from && t < to), [])
  assert.ok(times('winding').some((t) => t > to && t < to + 15))
})

test('figures speak rarely, one at a time, and only near the player', () => {
  const voices = ({ context }) => context.started.filter(({ buffer }) => /^(small\d|large|bear)/.test(buffer.name)).map(({ when }) => when)
  const near = voices(globe(before('ruutli'), { seconds: 300 }))
  assert.ok(near.length >= 5 && near.length <= 40, `${near.length} voices in 5 minutes`)
  near.forEach((t, i) => assert.ok(i === 0 || t - near[i - 1] > 4))
  for (const p of people) p.x += 50
  assert.deepEqual(voices(globe(before('ruutli'), { seconds: 300 })), [])
  for (const p of people) p.x -= 50
})

test('nothing starts while the sound is off or the tab is hidden, and notes do not pile up after it', () => {
  const wake = new Wake(store(before('ruutli')))
  const context = fakeContext()
  const mixer = new Mixer(context, fakeSounds(), city, { createParts: globeSounds(wake).createParts })
  const sound = Object.assign(Object.create(Sound.prototype), { context, mixer })
  const scene = { walker, people: () => people, vehicles: () => [] }
  const run = (seconds) => { for (let t = 0; t < seconds; t += 0.1) { context.currentTime += context.state === 'running' ? 0.1 : 0; sound.update(0.1, scene) } }
  run(8)
  const count = context.started.length
  assert.ok(count > 5)
  context.state = 'suspended'
  run(60)
  assert.equal(context.started.length, count)
  context.state = 'running'
  sound.update(0.1, scene)
  assert.ok(context.started.length - count < 8)
})
