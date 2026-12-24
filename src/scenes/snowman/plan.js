import { heaveAt } from '../../people/moves/snowman.js'
import { Part, soft, towards } from './Part.js'
import { Path } from './Path.js'
import { AHEAD, BASE, CARRIED, HEAD, HEIGHTS, HELD, MIDDLE, PATS, PRESSED, beforeHands, onGround } from './sizes.js'

// All places are [metres to the right, metres ahead] of the finished snowman, which looks ahead.

/** The ways of the two balls that roll. The larger one ends at the place of the snowman. */
export const WAYS = {
  base: new Path([[3.3, -1.6], [2.6, -3.3], [0.4, -4.4], [-2, -4.1], [-2.7, -2.3], [-1.5, -1], [0, 0]]),
  middle: new Path([[-3.9, 0.5], [-3.5, 2.4], [-1.2, 3.5], [1.4, 3], [1.75, 1.7], [1.55, 0.5]]),
}
/** The mother presses the head here. */
export const HEAD_AT = [3.9, 0.7]
const CENTRE = [0, 0]
/** Rolling speed in m/s, as in the clips. */
const SPEED = { base: 0.4, middle: 0.32 }
/** Seconds in which the first snow becomes a ball that can roll. */
const FIRST = { base: 14, middle: 11 }
/** Seconds of the lift of a ball, and until it lies on the snowman. */
const [LIFT, LAY] = [2.6, 1.3]

const mix = (a, b, t) => a + (b - a) * t
const clamp = (v) => Math.max(0, Math.min(1, v))
const back = ([r, a], [dr, da], size) => [r - dr * size, a - da * size]
const angleOf = (way) => towards(CENTRE, way)

const rollsFor = (ball) => WAYS[ball].length / SPEED[ball]
const [baseRolled, middleRolled] = ['base', 'middle'].map((ball) => FIRST[ball] + rollsFor(ball))

/** Kneels behind the first snow, and then rolls the ball along its way. */
function rolling(who, ball, { first, rolls, full }) {
  const way = WAYS[ball]
  const start = way.at(0)
  const seconds = rollsFor(ball)
  const grown = (t) => clamp(t / seconds)
  const place = (t) => {
    const { at, way: to } = way.at(t * SPEED[ball])
    const away = AHEAD[who] + beforeHands(mix(rolls, full, grown(t)))
    // The person comes from the knees to the feet.
    return { at: back(at, to, mix(PRESSED[who], away, soft(clamp(t / 0.8)))), faces: angleOf(to) }
  }
  return new Part(who, back(start.at, start.way, PRESSED[who]), angleOf(start.way))
    .stay('packSmall', FIRST[ball], { then: 'packLarge' })
    .move(seconds, { clips: ['rollSmall', 'rollLarge'], share: grown, clock: (t) => t, place, walks: SPEED[ball] })
}

const lift = (part, clipSeconds) => part.stay('heave', LIFT, { clock: (t) => clamp(t / LIFT) * 0.499 * clipSeconds })
/** Seconds of the clip `heave`. */
const HEAVE = 5

const father = rolling('father', 'base', BASE)
const [pickR, pickA] = WAYS.middle.at(Infinity).at
father.go([[-0.6, -0.9], [0.5, -0.95], [pickR, pickA - PRESSED.father]]).look([pickR, pickA])
const girl = rolling('girl', 'middle', MIDDLE).go([[2.35, 1.45]]).look(CENTRE)
father.until(Math.max(father.time, girl.time - 0.5))
const middleLifted = father.time
lift(father, HEAVE).look(CENTRE, 'hold', 0.9).go([[HELD, 0]], 'carryBall').look(CENTRE, 'hold', 0.5)
const middleLaid = father.time
father.stay('hold', LAY, { then: 'putOn' })
const middleOn = father.time

/** The mother needs this long for the small ball. */
const mother = new Part('mother', [HEAD_AT[0] + PRESSED.mother, HEAD_AT[1]], towards([1, 0], CENTRE)).stay('packSmall', middleOn + 1, { then: 'packLarge', share: (t) => t / (middleOn - 8) })
const headLifted = mother.time
lift(mother, HEAVE).go([[2.6, -0.9], [0.9, -1.5], [0, -1.1], [0, -HELD]], 'carryBall').look(CENTRE, 'hold', 0.6)
const headLaid = mother.time
mother.stay('hold', LAY, { then: 'putOn' })
const headOn = mother.time

father.stay('pat', headOn - middleOn + 2, { away: PATS.father - HELD })
girl.until(middleOn).go([[0.75, 1.3], [0, PATS.girl]]).look(CENTRE)
const girlPats = girl.time
girl.until(headOn + 0.4, 'pat')

const boy = new Part('boy', [HEAD_AT[0] - 0.1, HEAD_AT[1] + 0.75], towards([HEAD_AT[0] - 0.1, HEAD_AT[1] + 0.75], HEAD_AT))
  .until(middleOn + 0.5).go([[2, 1.9], [-0.6, 1.5], [-PATS.boy, 0]]).look(CENTRE).until(headOn + 4, 'pat')

// The mother ties the scarf, and then the father comes to her place with two twigs.
mother.stay('pat', 3.4, { away: PATS.mother - HELD })
const scarf = [headOn + 0.8, headOn + 2.6]
mother.go([[-0.4, -1.2], [-1.5, -0.6], [-1.5, 1.6], [0.35, 3.3]]).look(CENTRE)
father.until(mother.acts.find(({ clips }) => clips[0] === 'walk_slow').start + 1.2).go([[0.95, -0.7], [0, -1], [0, -HELD - 0.06]]).look(CENTRE)
father.stay('idle_a', 1.2, { then: 'armsOn' })
const twigs = [father.time, father.time + 0.9]
father.stay('armsOn', 1.6).go([[0.4, -1.1], [1.5, -0.6], [1.6, 1.8], [1.35, 2.75]]).look(CENTRE)

/** The girl reaches three times: stones for the eyes and the mouth, the carrot, and the buttons. */
const reaches = []
for (let k = 0; k < 3; k++) {
  girl.stay('idle_a', 1.3, { then: 'reach' })
  reaches.push([girl.time - 0.75, girl.time + 0.3])
  girl.stay('reach', 0.8).stay('idle_a', 0.9)
}
const OUT = 0
const ready = Math.max(father.time, mother.time, girl.time)
girl.go([[-0.55, 0.75], [-0.85, 0.35]])
girl.faces = OUT
boy.go([[-0.9, 0.7], [0, 1.15], [0.85, 0.35]])
boy.faces = OUT
girl.stay('idle_a', 0.8)
boy.stay('idle_a', 0.8)
const photo = Math.max(ready, girl.time, boy.time)
/** Seconds of the picture. */
const PICTURE = 9
mother.until(photo - 1).stay('pose-photo', PICTURE + 1)
girl.until(photo).stay('pose-wave', PICTURE)
boy.until(photo + 1).stay('pose-wave', PICTURE - 1)
father.until(photo + PICTURE)
girl.go([[-0.95, 1.3], [-0.85, 1.95]]).look(CENTRE)
boy.go([[0.8, 1.1], [0.5, 1.8]]).look(CENTRE)

export const PARTS = { father, mother, girl, boy }
for (const part of Object.values(PARTS)) part.stay('idle_a', 1)
/** Seconds until the snowman is ready, and until everybody stands and looks at it. */
export const READY = Math.max(twigs[1], reaches[2][1])
export const END = Math.max(...Object.values(PARTS).map(({ time }) => time))
/** The moments between the stages, for tests and pictures. */
export const STAGES = { baseRolls: FIRST.base, middleRolls: FIRST.middle, baseRolled, middleRolled, middleLifted, middleLaid, middleOn, girlPats, headLifted, headLaid, headOn, scarf: scarf[1], twigs: twigs[1], face: reaches[2][1], photo }
/** The things on the snowman: the seconds in which each one goes from a hand to its place, and whose right hand it is. */
export const THINGS = {
  stones: { from: reaches[0][0], to: reaches[0][1], who: 'girl' },
  carrot: { from: reaches[1][0], to: reaches[1][1], who: 'girl' },
  buttons: { from: reaches[2][0], to: reaches[2][1], who: 'girl' },
  scarf: { from: scarf[0], to: scarf[1] },
  twigs: { from: twigs[0], to: twigs[1] },
}

const onTheGround = (at, radius) => ({ at, y: onGround(radius), radius })
/** A ball in the hands of a person: on its way up from the ground, on the walk, and on its way to the top of the snowman. */
function inHands(who, time, { lifted, laid, height, radius }) {
  const { at, faces } = PARTS[who].when(time)
  const { y, ahead } = heaveAt(who, radius, Math.min(0.499, ((time - lifted) / LIFT) * 0.499))
  const down = clamp((time - laid - 0.5) / (LAY - 0.5))
  return { at: [at[0] - Math.sin(faces) * ahead, at[1] + Math.cos(faces) * ahead], y: mix(y, height, time > laid ? down : 0), radius, turned: faces }
}
/** A ball on the snowman keeps the side that it had in the hands. */
const laidBy = (who, time) => ({ at: CENTRE, turned: PARTS[who].when(time).faces })
const [MIDDLE_LAID, HEAD_LAID] = [laidBy('father', middleOn), laidBy('mother', headOn)]

function rolled(ball, { first, rolls, full }, time) {
  if (time < FIRST[ball]) return { ...onTheGround(WAYS[ball].at(0).at, mix(first, rolls, clamp((time - 0.5) / (FIRST[ball] - 0.5)))), s: 0 }
  const s = Math.min(WAYS[ball].length, (time - FIRST[ball]) * SPEED[ball])
  return { ...onTheGround(WAYS[ball].at(s).at, mix(rolls, full, s / WAYS[ball].length)), s }
}

/** The three balls at a time: { at, y, radius, s, turned }. `s` is the distance that a ball has rolled, and `turned` how far it was turned in the hands, in radians. */
export function ballsAt(time) {
  const middle = { lifted: middleLifted, laid: middleLaid, height: HEIGHTS.middle, radius: MIDDLE.full }
  const head = { lifted: headLifted, laid: headLaid, height: HEIGHTS.head, radius: HEAD.full }
  const pressed = clamp(((time - 0.5) * ((middleOn + 1) / (middleOn + 0.5))) / (middleOn - 8))
  return {
    base: rolled('base', BASE, time),
    middle: time < middleLifted ? rolled('middle', MIDDLE, time) : time >= middleOn ? { ...MIDDLE_LAID, y: HEIGHTS.middle, radius: MIDDLE.full, s: WAYS.middle.length } : { ...inHands('father', time, middle), s: WAYS.middle.length },
    head: time < headLifted ? { ...onTheGround(HEAD_AT, mix(HEAD.first, HEAD.full, pressed)), s: 0 } : time >= headOn ? { ...HEAD_LAID, y: HEIGHTS.head, radius: HEAD.full, s: 0 } : { ...inHands('mother', time, head), s: 0 },
  }
}
/** The snow in the two joints of the snowman, from 0 to 1. */
export const jointsAt = (time) => [clamp((time - middleOn) / 9), clamp((time - headOn) / 3)]
/** The share of the ways that the balls have rolled. */
export const rolledAt = (time) => Object.fromEntries(['base', 'middle'].map((ball) => [ball, clamp((time - FIRST[ball]) / rollsFor(ball))]))
