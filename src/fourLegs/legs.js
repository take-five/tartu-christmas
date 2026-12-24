// The legs are solved in the side view of the animal: `f` is ahead and `y` is up. An angle turns a bone from the pose of the model, and a
// positive one swings a hanging leg forward.
const turned = ([f, y], a) => [f * Math.cos(a) - y * Math.sin(a), y * Math.cos(a) + f * Math.sin(a)]
const plus = (p, q) => [p[0] + q[0], p[1] + q[1]]
const minus = (p, q) => [p[0] - q[0], p[1] - q[1]]
const size = ([f, y]) => Math.hypot(f, y)
const angle = (from, to) => Math.atan2(from[0] * to[1] - from[1] * to[0], from[0] * to[0] + from[1] * to[1])
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}

/** The turns of two bones `u` and `v` that reach along `way` together. `bend` is 1 when the joint between them goes ahead, or -1. */
function reach(u, v, way, bend) {
  const [a, b] = [size(u), size(v)]
  const c = clamp(size(way), Math.abs(a - b) * 1.001, (a + b) * 0.9995)
  const inner = Math.acos(clamp((a * a + c * c - b * b) / (2 * a * c), -1, 1)) * bend
  const first = angle(u, turned(way, inner))
  const middle = turned(u, first)
  return [first, angle(v, minus([(way[0] / size(way)) * c, (way[1] / size(way)) * c], middle))]
}

/** How the hoof or the paw turns in the air: it rolls over its toe, folds back, and is level again before it lands. */
const FOLD = { fore: 1.25, hind: 0.75 }
const foldAt = (s, kind) => -FOLD[kind] * smooth(0, 0.22, s) * (1 - smooth(0.4, 0.92, s)) + 0.1 * smooth(0.75, 0.92, s) * (1 - smooth(0.92, 1, s))

/**
 * The legs of a horse or a dog, whose bones have the names of a horse. `size` compares the legs with those of a horse, and `stand` moves
 * the feet of the standing animal ahead of their place in the model, in metres. `lead` is how far the elbow goes before the knee in the air.
 */
export class Legs {
  constructor(bones, { size: share, stand, lead }) {
    Object.assign(this, { share, lead })
    const joints = new Map(bones.map(({ name, at, end }) => [name, { at: [-at[2], at[1]], end: [-end[2], end[1]] }]))
    const bone = (name) => {
      const { at, end } = joints.get(`${name}R`)
      return { at, way: minus(end, at) }
    }
    this.fore = { blade: bone('blade'), arm: bone('arm'), forearm: bone('forearm'), cannon: bone('cannon'), hoof: bone('hoof') }
    this.hind = { thigh: bone('thigh'), shank: bone('shank'), shin: bone('shin'), hoof: bone('heel') }
    this.pelvis = joints.get('pelvis').at
    /** The place of each fetlock above the ground when the horse stands. */
    this.stand = { fore: plus(this.fore.hoof.at, [stand.fore, 0]), hind: plus(this.hind.hoof.at, [stand.hind, 0]) }
  }

  /** The turns of the bones of a foot from Feet.js. The body is lower by `drop` and turned by `pitch` around the joint of the pelvis. `roll` is the angle of a foot that rolls over its toe, and `rest` from 0 to 1 is a hind leg that rests on its toe. */
  solve(foot, { drop = 0, pitch = 0, roll = 0 } = {}, rest = 0) {
    const kind = foot.isFore ? 'fore' : 'hind'
    const fold = (foot.swing === null ? 0 : foldAt(foot.swing, kind) * foot.size) - 0.55 * rest - roll
    // A resting hoof stands on its toe.
    const fetlock = plus(this.stand[kind], [foot.ahead + rest * 0.1 * this.share, foot.lift + rest * 0.045 * this.share])
    const { way } = this[kind].hoof
    const rolled = plus(fetlock, minus(way, turned(way, -roll)))
    // The body moves, and the feet on the ground don't.
    const goal = plus(this.pelvis, turned(minus(plus(rolled, [0, drop]), this.pelvis), -pitch))
    return foot.isFore ? this.#fore(goal, foot, fold - pitch) : this.#hind(goal, fold - pitch)
  }

  #fore(goal, { ahead: moved, swing }, hoof) {
    const { blade, arm, forearm, cannon } = this.fore
    const ahead = moved / this.share
    // The shoulder blade swings more to the back than ahead, and gives the leg its length there.
    const turn = ahead * (0.47 - (0.23 * ahead) / Math.hypot(ahead, 0.2))
    const shoulder = plus(blade.at, turned(blade.way, turn))
    const long = (size(forearm.way) + size(cannon.way)) * 0.998
    // On the ground the knee is straight, and the elbow moves on its arc around the shoulder. In the air the elbow leads the knee.
    const way = minus(goal, shoulder)
    const [near, far] = [size(arm.way), size(way)]
    const inner = Math.acos(clamp((near * near + far * far - long * long) / (2 * near * far), -1, 1))
    const straight = angle(arm.way, turned(way, -inner))
    const free = swing === null ? 0 : smooth(0, 0.35, swing) * (1 - smooth(0.3, 0.95, swing))
    const upper = straight + (0.35 * ahead + this.lead - straight) * free
    const elbow = plus(shoulder, turned(arm.way, upper))
    const [first, second] = reach(forearm.way, cannon.way, minus(goal, elbow), 1)
    return { blade: turn, arm: upper, forearm: first, cannon: second, hoof }
  }

  /** Tendons make stifle and hock bend together: thigh and shin stay nearly parallel, and count as one bone here. */
  #hind(goal, heel) {
    const { thigh, shank, shin } = this.hind
    const [pair, middle] = reach(plus(thigh.way, shin.way), shank.way, minus(goal, thigh.at), 1)
    return { thigh: pair, shank: middle, shin: pair, heel }
  }
}
