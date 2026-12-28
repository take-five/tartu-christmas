import test from 'node:test'
import assert from 'node:assert/strict'
import * as THREE from 'three'
import { DRUM, PLAYS, TRIANGLE, palmOf } from '../../../src/globe/felt/playing.js'
import { band, setPose } from '../../../src/globe/path/scenes/band.js'
import { MARCH } from '../../../src/globe/sound/pieces.js'
import { boneMatrix } from '../../../src/people/gear/bone.js'
import { felt } from '../felt/folk.js'

const { characters } = await felt()
const players = Object.fromEntries(band.cast.map((one) => [one.plays, { ...one, character: characters.find(({ id }) => id === one.ids[0]), motion: {}, x: 0, y: 0, z: 0, heading: 0, scale: 1, width: 1 }]))
const at = (instrument, seconds) => { setPose(players[instrument], { at: seconds }, 0); return players[instrument] }
const palm = (figure, side) => palmOf(figure.character.skeleton, side).applyMatrix4(boneMatrix(figure, figure.character.skeleton.names.indexOf(`${side}Hand`)))
const notes = (gain) => MARCH.events.filter((event) => event.gain === gain).map((event) => event.at)

test('each player of the band has the figure and the clip of the instrument', () => {
  for (const [instrument, { character }] of Object.entries(players)) {
    assert.equal(character.figure, PLAYS[instrument].figure)
    assert.ok(character.clips[`play-${instrument}`])
  }
})

test('the mittens reach the places that the instruments need', () => {
  for (const [instrument, figure] of Object.entries(players)) for (let t = 0; t < 1; t += 0.125) {
    figure.motion = { clip: `play-${instrument}`, from: `play-${instrument}`, time: t, fromTime: t, fade: 1 }
    for (const [side, place] of Object.entries(PLAYS[instrument].hands(t))) {
      const far = palm(figure, side).distanceTo(new THREE.Vector3(...place))
      assert.ok(far < 0.02, `${instrument} ${side} at ${t}: ${far.toFixed(3)} m`)
    }
  }
})

test('a hand strikes the drum on every low note, and the hands take turns', () => {
  const low = (seconds, side) => palm(at('drum', seconds), side).y - DRUM.at[1]
  notes(0.75).forEach((seconds, i) => {
    const [strikes, rises] = i % 2 ? ['L', 'R'] : ['R', 'L']
    assert.ok(low(seconds, strikes) < 0.13, `${strikes} at ${seconds}`)
    assert.ok(low(seconds, rises) > 0.25, `${rises} at ${seconds}`)
  })
})

test('the triangle is struck with the chords and not between them', () => {
  const away = (seconds) => palm(at('triangle', seconds), 'R').distanceTo(new THREE.Vector3(...TRIANGLE.hit))
  const chords = notes(0.4).slice(0, -1)
  const [near, far] = [away(chords[0]), away(chords[0] + MARCH.beat)]
  assert.ok(far > near + 0.08)
  for (const seconds of chords) assert.ok(Math.abs(away(seconds) - near) < 0.01, `${seconds}`)
})

test('the bellows open and close, and the hands do not go into each other', () => {
  const wide = Array.from({ length: 40 }, (_, k) => { const figure = at('concertina', k * 0.1); return palm(figure, 'L').distanceTo(palm(figure, 'R')) })
  assert.ok(Math.min(...wide) > 0.22 && Math.max(...wide) > Math.min(...wide) + 0.2)
})
