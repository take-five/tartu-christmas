import * as THREE from 'three'
import { rng } from '../random.js'
import { CLOSE, createExpression, express } from './expression.js'
import { facingOf } from './gear/bone.js'

// What people look at. Without this everybody looks straight ahead while they walk, and nobody sees the player or the person beside them.
/** People farther away than this are too small to see their faces turn. The turn begins softly over the last metres. */
const [SEEN, SOFT] = [24, 5]
/** Somebody can notice the player at this distance, in metres. This share of the people does, and then not again for some seconds. */
const [NOTICES, CURIOUS, AGAIN] = [5.5, 0.55, [14, 40]]
/** People in one group or at one table are at most this far apart, in metres. */
const TOGETHER = 2.8
/** The largest angles between the face and the body: to the side, up and down. */
const [ASIDE, UP, DOWN] = [1.25, -0.6, 0.55]
/** Nobody looks at things farther to the side than this. */
const SIDES = 1.9
/** The head follows the eyes at these rates, one after the other, so that a turn starts and ends softly. */
const [QUICK, SLOW] = [9, 6]
/** Seconds of a blink and between two of them. */
const [BLINKS, OPEN] = [0.17, [1.4, 6]]
/** Clips in which the head is free. In the others people look at what they do. */
const FREE = /^(walk|idle|talk|listen|drink|sit|dine|serve|pose-tr(umpet|ombone)Rest)/
const UPRIGHT = /^(walk|idle|talk|listen|drink)/
/** The recording of the staff looks down at the table. Between two things people look up by this angle. */
const LOOKS_UP = -0.5

const random = rng(90210)
const [facing, aim] = [new THREE.Euler(), new THREE.Euler()]
const [recorded, wanted] = [new THREE.Matrix4(), new THREE.Matrix4()]
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const between = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
/** The angle from the front of somebody to a place. */
const angleTo = (p, to) => wrap(Math.atan2(to.x - p.x, to.z - p.z) - p.heading)
const eyesOf = ({ x, y, z, character, scale }) => ({ x, y: y + (character.eye ?? 1.6) * scale, z })

/** `group` of a person in a street scene is the scene, and of others only their age. `circle` is the number of a group on the square. */
const isWith = (p, q) => q !== p && (q === p.partner || (p.circle != null && q.circle === p.circle) || (p.group?.members && q.group === p.group) || (p.inside && q.inside && p.isGuest && q.isGuest && !p.way && !q.way)) && between(p, q) < TOGETHER

/** `sights` lists things worth a look: { x, y, z, reach }. `player` has the place of the eyes. */
export class Attention {
  constructor(sights = []) {
    this.sights = sights
  }

  /** Sets `gaze` of everybody whom the last picture showed near the player: { turn, stoop, blink, face }, where `turn` has the angles for the shader. */
  update(people, player, dt) {
    const near = people.filter((p) => {
      const isNear = p.level >= 0 && p.level < 2 && p.reach < SEEN
      if (!isNear) p.gaze = null
      return isNear
    })
    for (const p of near) this.#live(p, near, player, dt)
  }

  #live(p, near, player, dt) {
    const gaze = (p.gaze ??= { turn: new THREE.Euler(0, 0, 0, 'YXZ'), yaw: 0, pitch: 0, stoop: 0, blink: 0, midYaw: 0, midPitch: 0, left: random() * 2, target: null, aside: 0, nod: 0, rests: 0, isMet: false, open: random.range(...OPEN) })
    const { clip, time } = p.motion
    const share = clamp((SEEN - p.reach) / SOFT, 0, 1)
    gaze.rests -= dt
    gaze.left -= dt
    const away = between(p, player)
    // Each person decides once when the player comes near.
    if (away > NOTICES * 1.5) gaze.isMet = false
    else if (away < NOTICES && !gaze.isMet) {
      gaze.isMet = true
      if (gaze.rests < 0 && random() < CURIOUS) this.#lookAt(gaze, 'player', random.range(1.2, 2.8))
      gaze.rests = Math.max(gaze.rests, random.range(...AGAIN))
    }
    if (gaze.left < 0) this.#choose(p, gaze, near, away)

    facingOf(p, facing)
    let [yaw, pitch] = [gaze.aside, gaze.nod]
    let past = 0
    if (!FREE.test(clip)) [yaw, pitch] = [0, 0]
    else if (gaze.target) {
      const to = gaze.target === 'player' ? player : gaze.target.character ? eyesOf(gaze.target) : gaze.target
      const from = eyesOf(p)
      const angle = angleTo(p, to)
      if (Math.abs(angle) > SIDES) Object.assign(gaze, { target: null, aside: 0, nod: 0 })
      else {
        // The recording moves the head too, and the face must meet the target.
        yaw = clamp(angle, -ASIDE, ASIDE) - facing.y
        past = angle - clamp(angle, -ASIDE, ASIDE)
        pitch = clamp(Math.atan2(from.y - to.y, between(from, to)), UP, DOWN) - facing.x
      }
    }
    const [quick, slow] = [QUICK, SLOW].map((rate) => 1 - Math.exp(-rate * dt))
    gaze.midYaw += (clamp(yaw, -1.4, 1.4) * share - gaze.midYaw) * quick
    gaze.midPitch += (clamp(pitch, -0.9, 0.6) * share - gaze.midPitch) * quick
    gaze.yaw += (gaze.midYaw - gaze.yaw) * slow
    gaze.pitch += (gaze.midPitch - gaze.pitch) * slow
    // The head turns around the upright axis and not around its own, which would tilt a bent head to the shoulder.
    recorded.makeRotationFromEuler(facing).transpose()
    wanted.makeRotationFromEuler(aim.set(facing.x + gaze.pitch, facing.y + gaze.yaw, facing.z, 'YXZ'))
    gaze.turn.setFromRotationMatrix(recorded.multiply(wanted))
    gaze.stoop += ((UPRIGHT.test(clip) ? (p.stoop ?? 0) * share : 0) - gaze.stoop) * slow

    if (p.reach < CLOSE) {
      const { speaker } = p.group ?? {}
      const isMeeting = gaze.target === 'player' || Boolean(gaze.target?.character)
      const hears = () => near.some((q) => q.gaze?.face?.isSpeaking && isWith(p, q))
      const hasCompany = () => near.some((q) => isWith(p, q))
      express((gaze.face ??= createExpression()), { clip, time, ahead: { yaw: yaw - gaze.yaw + past, pitch: pitch - gaze.pitch }, isMeeting, isListener: Boolean(speaker) && speaker !== p, hears, hasCompany }, dt)
    } else gaze.face = null

    gaze.open -= dt
    if (gaze.open < -BLINKS) gaze.open = random.range(...OPEN)
    gaze.blink = gaze.open < 0 && p.reach < CLOSE ? Math.sin((-gaze.open / BLINKS) * Math.PI) : 0
  }

  #lookAt(gaze, target, left, aside = 0, nod = 0) {
    Object.assign(gaze, { target, left, aside, nod })
  }

  #choose(p, gaze, near, away) {
    const { clip } = p.motion
    if (gaze.rests < 0 && away < NOTICES && random() < 0.3) {
      gaze.rests = random.range(...AGAIN)
      return this.#lookAt(gaze, 'player', random.range(1, 2.2))
    }
    if (clip.startsWith('serve')) return this.#lookAt(gaze, null, random.range(1.5, 4), random.range(-0.3, 0.3), random() < 0.5 ? LOOKS_UP : 0)
    const speaker = p.group?.speaker
    const friends = near.filter((q) => isWith(p, q) && Math.abs(angleTo(p, q)) < SIDES)
    // At a table people also look down at their plate or out into the room.
    if (/^(sit|dine)/.test(clip) && random() < 0.4) return this.#lookAt(gaze, null, random.range(1, 2.5), random.range(-0.6, 0.6), random() < 0.5 ? random.range(0.15, 0.4) : 0)
    if (friends.length && random() < 0.72) return this.#lookAt(gaze, friends.includes(speaker) && random() < 0.7 ? speaker : random.pick(friends), random.range(1.4, 3.8))
    const sight = this.sights.find((s) => between(p, s) < s.reach && Math.abs(angleTo(p, s)) < SIDES)
    if (sight && random() < 0.2) return this.#lookAt(gaze, sight, random.range(1.8, 4.5))
    // The recordings of people who stand or sit have their own small movements.
    if (!clip.startsWith('walk')) return this.#lookAt(gaze, null, random.range(2, 6))
    if (random() < 0.3) return this.#lookAt(gaze, null, random.range(0.8, 2), (random() < 0.5 ? -1 : 1) * random.range(0.35, 0.8), random.range(-0.08, 0.05))
    // People often look at the snow before their feet.
    return this.#lookAt(gaze, null, random.range(1.5, 4.5), random.range(-0.12, 0.12), random() < 0.35 ? random.range(0.12, 0.3) : random.range(-0.05, 0.08))
  }
}
