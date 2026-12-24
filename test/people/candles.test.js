import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ADULT_EYE, CANDLE, LANTERN } from '../../src/people/candles.js'
import { Wearer } from '../../src/scenes/wear/Wearer.js'
import { createMembers } from '../../src/scenes/members.js'
import { rng } from '../../src/random.js'
import { readCharacters } from '../scenes/characters.js'

const ids = ['m3', 'm9', 'w2', 'w11', 'c4', 'c8']
const characters = await readCharacters(ids)

test('the light stays at one place in front of the body while a person walks, so its glow is on the right side of the face', () => {
  for (const id of ids) for (const [hold, { fist }] of [['candle', CANDLE], ['lantern', LANTERN]]) for (const act of ['walk', 'idle']) {
    const [person] = createMembers({ members: [{ id, size: 1, look: {}, hold }] }, characters, rng(1))
    const clip = `${act}-${hold}`
    const wearer = new Wearer(person)
    for (let share = 0; share < 1; share += 0.1) {
      Object.assign(person.motion, { clip, time: share * person.character.clips[clip].duration })
      wearer.follow()
      const wanted = fist.map((v) => (v * person.character.eye) / ADULT_EYE)
      const grip = wearer.grip('R').toArray()
      const away = Math.hypot(...grip.map((v, i) => v - wanted[i]))
      assert.ok(away < 0.05, `${id} ${clip} at ${share.toFixed(1)}: ${away.toFixed(3)} m, ${grip.map((v) => v.toFixed(2))}`)
      if (hold === 'candle') assert.ok(wearer.grip('L').distanceTo(wearer.grip('R')) < 0.24, `${id}: the left hand is beside the flame`)
    }
  }
})
