import assert from 'node:assert/strict'
import { test } from 'node:test'
import { SLIDE, momentOf } from '../../src/people/brassGestures.js'
import { brassQuartet } from '../../src/scenes/groups/brassQuartet.js'
import { readCharacters } from '../scenes/characters.js'
import { dress, nearest } from '../scenes/dressed.js'

const characters = await readCharacters(brassQuartet.members.map(({ id }) => id))
const made = dress(brassQuartet, characters)
const { people, outfit, mesh, step, points } = made
const lipsOf = (wearer) => ['L', 'R'].map((side) => wearer.joint(`${side}Upperlip`)).reduce((a, b) => a.add(b)).divideScalar(2).applyMatrix4(wearer.place)

/** Puts everybody at one moment of playing. `more` is the loudness of a trumpet or the place of a slide. */
function play(lift, more, fade = 1) {
  for (const p of people) {
    const clip = `pose-${p.plays}`
    const time = momentOf(p.plays, lift, more) * p.character.clips[clip].duration
    Object.assign(p, { raised: lift, force: p.plays === 'trumpet' ? more : 0 })
    Object.assign(p.motion, { clip, time, from: `${clip}Rest`, fromTime: 0, fade })
  }
  step(0)
}

test('both hands hold the instrument while it goes up, while it plays, and in a pause', () => {
  for (const [lift, more, fade] of [[1, 0, 1], [1, 0.5, 1], [1, 1, 1], [0.5, 0, 1], [0, 0, 1], [0, 0, 0], [0.3, 0, 0.5]]) {
    play(lift, more, fade)
    const all = points()
    for (const [i, p] of people.entries()) for (const side of ['L', 'R']) {
      const away = nearest(all, mesh.geometry.index, outfit.wearers[i].grip(side))
      assert.ok(away < 0.045, `${p.character.id}, ${p.plays}, hand ${side} at ${lift}, ${more}, ${fade}: ${away.toFixed(3)} m`)
    }
  }
})

test('the mouthpiece is at the lips while somebody plays, and away from them in a pause', () => {
  for (const more of [0, 0.5, 1]) {
    play(1, more)
    const all = points()
    for (const [i, p] of people.entries()) {
      const away = nearest(all, mesh.geometry.index, lipsOf(outfit.wearers[i]))
      assert.ok(away < 0.025, `${p.character.id}: ${away.toFixed(3)} m`)
    }
  }
  play(0, 0, 0)
  const all = points()
  for (const wearer of outfit.wearers) assert.ok(nearest(all, mesh.geometry.index, lipsOf(wearer)) > 0.12)
})

test('the right hand of a trombone goes ahead with the slide, and the left one stays', () => {
  const hands = (i) => ({ L: outfit.wearers[i].grip('L'), R: outfit.wearers[i].grip('R') })
  for (const [i, p] of people.entries()) {
    if (p.plays !== 'trombone') continue
    play(1, 0)
    const closed = hands(i)
    play(1, 1)
    const open = hands(i)
    assert.ok(Math.abs(open.R.distanceTo(closed.R) - SLIDE) < 0.05, `${p.character.id}: ${open.R.distanceTo(closed.R).toFixed(3)} m`)
    assert.ok(open.L.distanceTo(closed.L) < 0.04)
  }
})

test('an instrument does not jump on its way to the lips', () => {
  const place = () => points()[0]
  let last = null
  for (let k = 0; k <= 60; k++) {
    play(Math.max(0, k / 30 - 1), 0, Math.min(1, k / 30))
    const now = place()
    if (last) assert.ok(now.distanceTo(last) < 0.06, `${now.distanceTo(last).toFixed(3)} m in step ${k}`)
    last = now
  }
})
