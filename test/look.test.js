import test from 'node:test'
import assert from 'node:assert/strict'
import { dress, isSeated, packLook } from '../src/people/look.js'
import { rng } from '../src/random.js'

const woman = { age: 'adult', sex: 'female', hair: ['#5f4028', '#c9a468'], extras: ['pack', 'bag'], check: true }
const many = (character, options) => { const random = rng(5); return Array.from({ length: 400 }, () => dress(character, random, options)) }
const light = (hex) => parseInt(hex.slice(1, 3), 16) + parseInt(hex.slice(3, 5), 16) + parseInt(hex.slice(5, 7), 16)

test('coats are mostly dark or muted, and a few are bright', () => {
  const coats = many(woman).map((l) => l.coat)
  const dark = coats.filter((c) => light(c) < 330).length / coats.length
  assert.ok(dark > 0.55 && dark < 0.95, `${dark}`)
  assert.ok(new Set(coats).size > 18)
})

test('hair stays within the colours that fit the face, and a hat on the head takes the colour of hats', () => {
  assert.deepEqual([...new Set(many(woman).map((l) => l.hair))].sort(), woman.hair)
  assert.ok(many({ ...woman, hairIs: 'hat' }).every((l) => l.hair === l.hat))
})

test('nobody gets a coat that a copy already wears', () => {
  const worn = new Map(many(woman).slice(0, 12).map((l) => [l.coat, 30]))
  assert.ok(many(woman, { worn }).every((l) => !worn.has(l.coat)))
})

test('when every coat is worn, the one that is furthest away comes again', () => {
  const worn = new Map([...new Set(many(woman).map((l) => l.coat))].map((coat, i) => [coat, i === 3 ? 90 : 20]))
  assert.deepEqual([...new Set(many(woman, { worn }).map((l) => l.coat))], [[...worn.keys()][3]])
})

test('some people carry a backpack or a bag, and never one that their character does not have', () => {
  const share = (list, item) => list.filter((l) => l.carried === item).length / list.length
  assert.ok(share(many(woman), 'pack') > 0.1 && share(many(woman), 'bag') > 0.2)
  assert.equal(share(many({ ...woman, extras: ['bag'] }), 'pack'), 0)
  assert.equal(share(many(woman, { carries: false }), null), 1)
})

test('a look becomes eight numbers that a 32-bit float holds exactly', () => {
  const look = { coat: '#ffffff', hat: '#000001', scarf: '#010000', trousers: '#123456', shoes: '#654321', hair: '#abcdef', bag: '#fffffe', carried: 'bag', check: true, hatBand: false, scarfBand: true }
  const numbers = packLook(look, true)
  assert.deepEqual(numbers, [0xffffff, 1, 0x10000, 0x123456, 0x654321, 0xabcdef, 0xfffffe, 1 + 4 + 16 + 32])
  assert.deepEqual([...new Float32Array(numbers)], numbers)
  const staff = packLook({ ...look, carried: null, check: false, scarfBand: false, noHat: true, noScarf: true, apron: true }, false, 'bright')
  assert.equal(staff[7], 64 + 256 + 512 + 32768)
  assert.equal(new Float32Array(staff)[7], staff[7])
})

test('only somebody on a seat with a back has the bit that hides a tail', () => {
  const look = { coat: '#ffffff', hat: '#000001', scarf: '#010000', trousers: '#123456', shoes: '#654321', hair: '#abcdef', bag: '#fffffe' }
  for (const clip of ['sit', 'sit_b', 'dine_a', 'reins', 'drive']) assert.ok(isSeated({ clip }), clip)
  for (const clip of ['walk_a', 'skate', 'rideHigh', 'rideLow', 'serve', 'drink']) assert.ok(!isSeated({ clip }), clip)
  assert.equal(packLook(look, false, 'room', true)[7], 65536 + 131072)
  assert.equal(packLook(look, false, null, false)[7], 0)
})
