// The joints of a person of 1.8 m who looks to +z. The left side of the person is +x.
import { add, dot, sub, unit } from './Clay.js'
import { apply, frame, rotation } from './frames.js'

const THIGH = 0.44
const SHIN = 0.42
const UPPER_ARM = 0.3
const FOREARM = 0.26

/** The middle joint of a limb with two bones. It bends towards `hint`. A target out of reach is moved closer. */
export function bend(from, to, upper, lower, hint) {
  const way = sub(to, from)
  const reach = Math.min(Math.hypot(...way), (upper + lower) * 0.999)
  const u = unit(way)
  const end = add(from, u, reach)
  const along = (upper * upper - lower * lower + reach * reach) / (2 * reach)
  const side = unit(add(hint, u, -dot(hint, u)))
  return [add(add(from, u, along), side, Math.sqrt(Math.max(0, upper * upper - along * along))), end]
}

/**
 * `hips` is the middle of the hips. `waist`, `chest` and `head` are [nod, turn, lean] of these parts in the room, not to each other.
 * Hands and feet are { at, hint }, where `hint` is the direction in which the elbow or the knee points.
 */
export function joints({ hips = [0, 0.95, 0], waist = [0, 0, 0], chest = [0, 0, 0], head = [0, 0, 0], left = {}, right = {}, leftFoot = {}, rightFoot = {}, trunk = 0.5, broad = 0.185 }) {
  const pelvis = frame(hips, rotation(...waist), 1)
  const middle = apply(pelvis, [0, 0.13, 0])
  const spine = frame(middle, rotation(...chest), 1)
  const neck = apply(spine, [0, trunk - 0.07, -0.015])
  const skull = frame(add(neck, rotation(...head.map((v) => v * 0.8)).slice(3, 6), 0.176), rotation(...head), 1.1)
  skull.origin = add(skull.origin, rotation(...head).slice(6, 9), 0.03)
  const side = (s, hand, foot) => {
    const shoulder = apply(spine, [broad * s, trunk - 0.13 + (hand.lift ?? 0), -0.01])
    const [elbow, wrist] = bend(shoulder, hand.at ?? [0.25 * s, hips[1] - 0.1, 0.05], UPPER_ARM, FOREARM, hand.hint ?? [0.3 * s, 0, -1])
    const hip = apply(pelvis, [0.095 * s, -0.02, 0])
    const [knee, ankle] = bend(hip, foot.at ?? [0.11 * s, 0.08, 0], THIGH, SHIN, foot.hint ?? [0.15 * s, 0, 1])
    return { s, shoulder, elbow, wrist, hip, knee, ankle, toes: unit(foot.toes ?? [0.25 * s, -0.12, 1]) }
  }
  return { pelvis, spine, neck, skull, middle, trunk, broad, left: side(1, left, leftFoot), right: side(-1, right, rightFoot) }
}
