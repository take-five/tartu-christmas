import * as THREE from 'three'
import { rng } from '../../random.js'
import { DUTY, Feet } from '../../fourLegs/Feet.js'
import { Legs } from '../../fourLegs/legs.js'

const { sin, cos, PI } = Math
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const soft = (t) => t * t * (3 - 2 * t)
export const GAIT = { begin: DUTY, stride: [1, 0.36], step: 0.55, smallest: 0.05, fore: 0.1, lift: { fore: 0.13, hind: 0.1 } }
/** The hind feet of the model stand too far back. */
const LEGS = { size: 1, stand: { fore: 0.015, hind: 0.13 }, lead: 0.25 }
/** The neck is lower than in the model, because a horse in harness pulls: when it walks and when it stands, in radians. */
const NECK = { walk: -0.2, stand: -0.34 }
/** Seconds between two moves of a standing horse. */
const PAUSES = { weight: [14, 30], look: [5, 14], ear: [1.2, 5], tail: [4, 11], shake: [35, 80] }
const LASTS = { weight: 1.6, look: 3.5, ear: 0.45, tail: 1.8, shake: 1.3 }

/** One horse: its skeleton, and how it walks and stands. It has no drawing, so tests can look at its joints. */
export class Horse {
  feet = new Feet(GAIT)
  bones = new Map()
  /** 1 when it walks and 0 when it stands, with a soft change. */
  going = 0
  #time = 0
  #moves = new Map()
  /** The hind leg that rests, -1 left or 1 right, and how much. */
  #resting = { side: 1, share: 0 }

  constructor(bones, random = rng(12)) {
    this.random = random
    this.legs = new Legs(bones, LEGS)
    const places = new Map(bones.map(({ name, at }) => [name, at]))
    this.root = new THREE.Bone()
    for (const { name, parent, at } of bones) {
      const bone = Object.assign(new THREE.Bone(), { name })
      const from = places.get(parent) ?? [0, 0, 0]
      bone.position.set(...at.map((v, i) => v - from[i]))
      ;(this.bones.get(parent) ?? this.root).add(bone)
      this.bones.set(name, bone)
    }
    this.home = this.bones.get('pelvis').position.clone()
    for (const name of Object.keys(PAUSES)) this.#moves.set(name, { wait: this.random.range(...PAUSES[name]), t: 1, side: 1 })
    this.pose()
  }

  /** `way` is the distance since the last call, in metres. */
  update(way, dt) {
    this.#time += dt
    const speed = dt > 0 ? way / dt : 0
    this.feet.update(way, dt)
    this.going += (clamp(speed / 0.8, 0, 1) - this.going) * (1 - Math.exp(-dt * 3))
    for (const [name, move] of this.#moves) this.#idle(name, move, dt)
    this.pose()
  }

  #idle(name, move, dt) {
    if (move.t < 1) move.t = Math.min(1, move.t + dt / LASTS[name])
    else if ((move.wait -= dt) < 0) Object.assign(move, { t: 0, wait: this.random.range(...PAUSES[name]), side: this.random() < 0.5 ? -1 : 1, size: this.random.range(0.5, 1) })
    if (name !== 'weight') return
    // The weight goes to the other hind leg while it stands, and both carry it in a walk.
    const rest = this.#resting
    const isStill = this.going < 0.05 && this.feet.feet.every(({ swing }) => swing === null)
    const goal = isStill && rest.side === move.side ? 1 : 0
    rest.share = clamp(rest.share + Math.sign(goal - rest.share) * dt / LASTS.weight, 0, 1)
    if (rest.share === 0) rest.side = move.side
  }

  /** A move that rises and falls again, from -1 to 1 by its side. */
  #bump(name) {
    const { t, side, size } = this.#moves.get(name)
    return t < 1 ? sin(PI * soft(t)) * side * size : 0
  }

  #turn(name, x, y = 0, z = 0) {
    this.bones.get(name).rotation.set(x, y, z)
  }

  pose() {
    const { cycle } = this.feet
    const { going } = this
    const still = 1 - going
    const breath = sin(this.#time * 1.5) * 0.006 * still
    const rest = this.#resting
    const eased = soft(rest.share)
    // The back rises and falls twice in a cycle. It is lowest when the feet are far apart.
    const beat = 4 * PI * cycle
    const drop = 0.012 + going * (0.014 + 0.013 * cos(beat - 0.4)) + 0.01 * eased
    const pitch = going * 0.012 * sin(beat)
    const pelvis = this.bones.get('pelvis')
    pelvis.position.copy(this.home)
    pelvis.position.y -= drop
    // The hip of the resting leg is lower, and in a walk the back swings a little to the side that carries.
    const roll = going * 0.022 * sin(2 * PI * cycle + 0.6) - eased * rest.side * 0.035
    this.#turn('pelvis', pitch, going * 0.02 * cos(2 * PI * cycle), roll)
    this.#turn('chest', breath, -going * 0.035 * cos(2 * PI * cycle), -roll * 1.4)

    const [look, shake] = [this.#bump('look') * still, this.#bump('shake') * still]
    const nod = going * 0.045 * sin(beat + 0.9)
    const neck = NECK.stand + (NECK.walk - NECK.stand) * going + breath * 2 + Math.abs(look) * 0.12
    const rattle = shake * sin(this.#time * 34) * 0.16
    this.#turn('neck1', neck * 0.6 + nod, look * 0.24, rattle * 0.3)
    this.#turn('neck2', neck * 0.4 + nod * 0.6, look * 0.26, rattle * 0.7)
    // The face stays nearly upright while the neck goes up and down.
    this.#turn('head', -neck * 0.42 - nod * 1.1 + 0.05, look * 0.16, rattle)

    const flick = this.#moves.get('ear')
    const twitch = flick.t < 1 ? sin(PI * flick.t) : 0
    for (const [name, side] of [['earL', -1], ['earR', 1]]) {
      const own = flick.side === side ? twitch : 0
      this.#turn(name, 0.12 - 0.3 * own - Math.abs(rattle), side * (-0.15 - 0.8 * own) + look * 0.3, side * 0.05)
    }

    const swish = this.#bump('tail') * (0.35 + 0.65 * still)
    const sway = going * 0.07 * sin(2 * PI * cycle - 0.8)
    for (const [i, name] of ['tail1', 'tail2', 'tail3'].entries()) this.#turn(name, 0.05 * going, 0, (sway + swish * 0.32 * sin(PI * 2 * this.#moves.get('tail').t - i * 0.7)) * (0.7 + i * 0.3))

    for (const foot of this.feet.feet) {
      const side = foot.side < 0 ? 'L' : 'R'
      const turns = this.legs.solve(foot, { drop, pitch }, !foot.isFore && rest.side === foot.side ? eased : 0)
      let above = 0
      for (const [name, turn] of Object.entries(turns)) {
        this.#turn(name + side, turn - above)
        above = turn
      }
      // The legs stay upright below a body that rolls.
      this.bones.get(foot.isFore ? `blade${side}` : `thigh${side}`).rotation.z = foot.isFore ? roll * 0.4 : -roll
    }
  }
}
