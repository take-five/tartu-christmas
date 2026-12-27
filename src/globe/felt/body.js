import * as THREE from 'three'
import { mix, smooth, through } from './Sewing.js'

const TURN = Math.PI * 2
const vec = (...p) => new THREE.Vector3(...p)
const matrixAt = (at, along, face) => {
  const y = along.clone().normalize()
  const x = y.clone().cross(face).normalize()
  return new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)).setPosition(at)
}

/** The place and the bones of everything below the head. `joints` are those of softRest() by name, and `form` lists rings of the coat [up, half width, half depth, forward]. */
export class Body {
  constructor(joints, form) {
    Object.assign(this, { joints, form })
    this.hip = joints.LThigh.y
    this.neck = joints.Neck.y
    /** Everything is made for a grown-up with a neck at this height. */
    this.size = this.neck / 0.945
    this.torso = this.torso.bind(this)
  }

  /** The bones of a point of the coat. Below the hips it goes partly with the legs, so it swings in a step and lies on the lap of somebody who sits. */
  torso(p) {
    const { hip, joints } = this
    if (p.y < hip) {
      // The back stays below somebody who sits, and only the front lies on the lap.
      const front = smooth(-0.5, 0.8, p.z / Math.hypot(p.x, p.z, 1e-6))
      const k = mix(0.1, 0.55, front) * smooth(hip + 0.02, hip - 0.22 * this.size, p.y)
      const left = smooth(-0.24 * this.size, 0.24 * this.size, p.x)
      return [['Pelvis', 1 - k], ['LThigh', k * left], ['RThigh', k * (1 - left)]]
    }
    const chain = ['Pelvis', 'Spine', 'Spine1', 'Spine2']
    const i = Math.max(0, chain.findLastIndex((name) => joints[name].y <= p.y))
    if (i === 3) return [['Spine2', 1]]
    const t = (p.y - joints[chain[i]].y) / (joints[chain[i + 1]].y - joints[chain[i]].y)
    return [[chain[i], 1 - t], [chain[i + 1], t]]
  }

  /** A point on the coat, seen from its axis. `angle` is 0 at the front and grows to the left. */
  on(angle, y, lift = 0) {
    const { form } = this
    const i = Math.max(1, form.findIndex(([h]) => h >= y))
    const [a, b] = [form[i - 1], form[i]]
    const t = Math.max(0, Math.min(1, (y - a[0]) / (b[0] - a[0])))
    const [w, d, z] = [1, 2, 3].map((k) => mix(a[k] ?? (k === 2 ? a[1] : 0), b[k] ?? (k === 2 ? b[1] : 0), t))
    return vec(Math.sin(angle) * (w + lift), y, Math.cos(angle) * (d + lift) + z)
  }

  /** The direction out of the coat at a point. */
  out(angle, y) {
    const e = 0.01
    const across = this.on(angle + e, y).sub(this.on(angle - e, y))
    return across.cross(this.on(angle, y + e).sub(this.on(angle, y - e))).normalize()
  }

  /** A frame on the coat: x to the left, y up and z out. */
  frame(angle, y, lift = 0) {
    const z = this.out(angle, y)
    const x = vec(0, 1, 0).cross(z).normalize()
    return new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(this.on(angle, y, lift))
  }

  /** The coat between two heights. Bands of other colours are more calls that lie on it with a little `lift`. */
  coat(sew, { from = 0, to = 1, lift = 0, folds = 0, around = 30, rows = 16, ...style }) {
    const { form } = this
    const [low, high] = [form[0][0], form.at(-1)[0]]
    const profile = Array.from({ length: 13 }, (_, i) => {
      const y = mix(mix(low, high, from), mix(low, high, to), i / 12)
      const t = form.findIndex(([h]) => h >= y - 1e-6)
      const j = Math.max(1, t)
      const s = (y - form[j - 1][0]) / (form[j][0] - form[j - 1][0])
      const [, w, d, z] = through(form.map(([h, a, b = a, c = 0]) => [h, a, b, c]), (j - 1 + s) / (form.length - 1))
      return [y, w + lift, d + lift, z]
    })
    // A hem or an edge turns in, so the cloth looks thick.
    const [first, last] = [profile[0], profile.at(-1)]
    const turnIn = ([y, w, d, z], up) => [y + up, Math.max(0, w - 0.028), Math.max(0, d - 0.028), z]
    const rings = [...(from === 0 || lift ? [turnIn(first, 0.014)] : []), ...profile, ...(lift ? [turnIn(last, -0.008)] : [])]
    const warp = folds ? (p, a) => {
      const k = smooth(this.hip + 0.12 * this.size, low, p.y) * folds
      const by = 1 + k * Math.sin(a * 9)
      return p.set(p.x * by, p.y, p.z * by)
    } : undefined
    sew.lathe(rings, { around, rows: Math.max(3, Math.round(rows * (to - from))), warp, bind: this.torso, ...style })
  }

  /** The bones of a point of an arm. */
  #arm(side) {
    const { joints } = this
    const [a, b, c] = ['UpperArm', 'Forearm', 'Hand'].map((name) => joints[side + name])
    const way = c.clone().sub(a).normalize()
    const elbow = b.clone().sub(a).dot(way)
    return (p) => {
      const s = p.clone().sub(a).dot(way)
      const [k, body] = [smooth(elbow - 0.07, elbow + 0.07, s), 1 - smooth(-0.07, 0.05, s)]
      return [[`${side}UpperArm`, (1 - k) * (1 - body)], [`${side}Forearm`, k], ['Spine2', body]]
    }
  }

  /** Two sleeves with cuffs. */
  sleeves(sew, { thick = 0.082, cuff = {}, ...style }) {
    for (const side of ['L', 'R']) {
      const [a, b, c] = ['UpperArm', 'Forearm', 'Hand'].map((name) => this.joints[side + name])
      const bind = this.#arm(side)
      const r = thick * this.size
      const start = a.clone().lerp(vec(0, a.y - 0.02, 0), 0.34)
      sew.tube([start, a, a.clone().lerp(b, 0.5), b, b.clone().lerp(c, 0.5), c], (t) => r * (1.12 - 0.22 * t - 0.12 * Math.max(0, 0.18 - t)), { around: 14, rows: 12, stitches: 24, bind, ...style })
      if (!cuff) continue
      const way = c.clone().sub(b).normalize()
      const frame = matrixAt(c.clone().addScaledVector(way, -0.035 * this.size), way, vec(0, 0, 1))
      const w = r * 1.02
      sew.lathe([[-0.034, w * 0.8], [-0.034, w * 1.02], [-0.008, w * 1.1], [0.018, w * 1.06], [0.026, w * 0.9], [0.022, w * 0.6]].map(([y, k]) => [y * this.size, k]), { around: 14, rows: 7, stitches: 24, yarn: 'rib', matrix: frame, bind: `${side}Forearm`, ...style, chart: 'plain', ...cuff })
    }
  }

  /** The frame of a hand: y goes along the fingers and x to the thumb. */
  hand(side) {
    const { joints } = this
    const at = joints[`${side}Hand`]
    const along = joints[`${side}Finger2`].clone().sub(at).normalize()
    const thumb = joints[`${side}Finger01`].clone().sub(at)
    thumb.addScaledVector(along, -thumb.dot(along)).normalize()
    return new THREE.Matrix4().makeBasis(thumb, along, thumb.clone().cross(along)).setPosition(at)
  }

  /** Large mittens with a pointed end and a chart, as in Estonia. */
  mittens(sew, { size = 1, tip, ...style }) {
    const k = size * this.size
    for (const side of ['L', 'R']) {
      const matrix = this.hand(side)
      const bind = `${side}Hand`
      const mine = { matrix, bind, yarn: 'knit', ...style }
      const last = sew.lathe([[-0.045, 0.045], [-0.03, 0.056, 0.05], [0.01, 0.063, 0.051], [0.06, 0.071, 0.053], [0.105, 0.064, 0.048], [0.14, 0.04, 0.034], [0.162, 0.008, 0.008], [0.165, 0]].map(([y, w, d = w]) => [y * k, w * k, d * k]), { around: 14, rows: 11, stitches: 32, ...mine })
      sew.tube([vec(0.035, -0.005, 0.004), vec(0.075, 0.03, 0.006), vec(0.088, 0.072, 0.006)].map((p) => p.multiplyScalar(k)), (t) => k * (0.031 - 0.006 * t), { around: 9, rows: 5, stitches: 16, ...mine, chart: 'plain', colour: tip ?? style.colour, from: last })
    }
  }

  /** A mug in the right mitten, for people who drink. `cup` has the directions up and ahead of the hand while it does that. */
  mug(sew, { up, ahead }, { colour = '#b3262f', second = '#f3e9d6' } = {}) {
    const k = this.size
    const at = vec(0, 0.075 * k, 0).applyMatrix4(this.hand('R')).addScaledVector(ahead, 0.07 * k)
    const matrix = matrixAt(at, up, ahead)
    const mine = { matrix, bind: 'RHand', part: 'cup', colour }
    sew.lathe([[-0.05, 0], [-0.05, 0.036], [-0.045, 0.043], [0.045, 0.047], [0.05, 0.044], [0.044, 0.038], [0.03, 0.036], [0.03, 0]].map((r) => r.map((v) => v * k)), { around: 16, rows: 12, yarn: 'knit', chart: 'zigzag', second, stitches: 32, ...mine })
    sew.tube([vec(-0.042, 0.025, 0), vec(-0.075, 0.018, 0), vec(-0.075, -0.02, 0), vec(-0.042, -0.026, 0)].map((p) => p.multiplyScalar(k)), 0.009 * k, { around: 6, rows: 8, least: 1, ...mine })
    sew.lathe([[0.032, 0.038], [0.036, 0.036], [0.044, 0.02], [0.045, 0]].map((r) => r.map((v) => v * k)), { around: 12, rows: 4, yarn: 'curls', ...mine, colour: '#fbf5ea' })
  }

  /** Two trousers, from the hips into the boots. */
  legs(sew, { thick = 0.1, ...style }) {
    for (const side of ['L', 'R']) {
      const [a, b, c] = ['Thigh', 'Calf', 'Foot'].map((name) => this.joints[side + name])
      const r = thick * this.size
      const bind = (p) => {
        const k = smooth(b.y + 0.05, b.y - 0.05, p.y)
        return [[`${side}Thigh`, 1 - k], [`${side}Calf`, k]]
      }
      sew.tube([a.clone().setY(a.y + 0.06), a, b, c], (t) => r * (1.08 - 0.22 * t), { around: 12, rows: 9, stitches: 32, bind, ...style })
    }
  }

  /** Felt boots in the form of valenki. `shaft` is their height, and `sock` the style of a knitted edge above them. */
  boots(sew, { size = 1, shaft = 0.21, sock, sole = '#4a342c', trim, curl = 0, ...style }) {
    const k = size * this.size
    for (const side of ['L', 'R']) {
      const [ankle, toe] = ['Foot', 'Toe0'].map((name) => this.joints[side + name])
      const matrix = new THREE.Matrix4().makeRotationY(Math.atan2(toe.x - ankle.x, toe.z - ankle.z)).setPosition(ankle.x, 0, ankle.z)
      const bind = (p) => {
        const w = smooth(0.11 * k, 0.17 * k, p.y)
        return [[`${side}Foot`, 1 - w], [`${side}Calf`, w]]
      }
      const mine = { matrix, bind, kind: 3 }
      const scaled = (rows) => rows.map(([y, w, d, z]) => [y * k, w * k, d * k, z * k])
      const warp = curl ? (p) => p.setY(p.y + curl * k * smooth(0.12 * k, 0.21 * k, p.z)) : undefined
      sew.lathe(scaled([[0.022, 0.05, 0.1, 0.045], [0.026, 0.078, 0.135, 0.045], [0.055, 0.087, 0.142, 0.045], [0.09, 0.083, 0.124, 0.034], [0.122, 0.074, 0.092, 0.012], [0.155, 0.072, 0.075, -0.004], [shaft, 0.083, 0.084, -0.008], [shaft + 0.008, 0.078, 0.079, -0.008], [shaft - 0.01, 0.06, 0.06, -0.008]]), { around: 18, rows: 14, stitches: 32, warp, ...mine, ...style })
      sew.lathe(scaled([[0.004, 0, 0, 0.045], [0, 0.07, 0.128, 0.045], [0.006, 0.09, 0.148, 0.045], [0.022, 0.092, 0.15, 0.045], [0.03, 0.084, 0.142, 0.045]]), { around: 18, rows: 4, warp, colour: sole, ...mine })
      // Blanket stitches join the boot and the sole.
      const n = 22
      const edge = (a, y, out) => vec(Math.sin(a) * (0.087 + out) * k, y * k, (Math.cos(a) * (0.144 + out) + 0.045) * k)
      const list = Array.from({ length: n }, (_, i) => (i / n) * TURN).map((a) => [edge(a, 0.024, 0.006), edge(a, 0.05, 0.001)])
      sew.stitches(warp ? list.map((pair) => pair.map((p) => warp(p))) : list, { colour: trim ?? '#e8d9b8', ...mine })
      if (sock) sew.lathe(scaled([[shaft - 0.03, 0.08, 0.08, -0.008], [shaft - 0.025, 0.095, 0.095, -0.008], [shaft + 0.012, 0.099, 0.099, -0.008], [shaft + 0.04, 0.095, 0.095, -0.008], [shaft + 0.045, 0.075, 0.075, -0.008]]), { around: 16, rows: 7, stitches: 40, yarn: 'rib', ...mine, bind: `${side}Calf`, ...sock })
    }
  }

  /** A scarf in two turns around the neck, with one or two ends on the coat. */
  scarf(sew, { thick = 0.052, wide = 0.15, ends = [[0.35, 0.3]], fringe = true, chart = 'plain', ...style }) {
    const k = this.size
    const near = { part: 'scarf', yarn: 'knit', dye: 'scarf', ...style }
    const bind = [['Spine2', 0.75], ['Neck', 0.25]]
    for (const [up, out, tilt] of [[-0.02, 0.012, 0.1], [0.045, -0.012, -0.08]]) {
      const ring = Array.from({ length: 17 }, (_, i) => {
        const a = (i / 16) * TURN + Math.PI
        const r = (wide + out) * k
        return vec(Math.sin(a) * r * 1.05, this.neck + up * k + Math.cos(a) * tilt * r - 0.012 * k, Math.cos(a) * r + 0.008 * k)
      })
      sew.tube(ring, thick * k, { around: 10, rows: 26, stitches: 16, up: [0, 1, 0], bind: () => bind, chart, ...near })
    }
    for (const [angle, long] of ends) {
      const down = (t) => this.on(angle + 0.08 * Math.sin(t * 3), this.neck - (0.03 + t * long) * k, (0.03 + 0.012 * Math.sin(t * 4)) * k)
      const points = [0, 0.25, 0.5, 0.75, 1].map(down)
      const style2 = { ...near, chart: chart === 'plain' ? 'plain' : chart, bind: this.torso }
      const w = thick * 1.25 * k
      sew.tube(points, w, { around: 10, rows: 9, stitches: 16, flat: 0.34, up: this.out(angle, points[2].y).toArray(), ...style2 })
      if (!fringe) continue
      const across = vec(Math.cos(angle), 0, -Math.sin(angle))
      for (let i = -2; i <= 2; i++) {
        const top = points[4].clone().addScaledVector(across, i * w * 0.42)
        sew.tube([top, top.clone().add(vec(0, -0.03 * k, 0.004)), top.clone().add(vec(i * 0.003, -0.062 * k, 0.002))], 0.0085 * k, { around: 5, rows: 3, stitches: 4, ...style2, yarn: 'strands', chart: 'plain', least: 1 })
      }
    }
  }

  /** A button with a cross of thread. */
  button(sew, matrix, r, { colour = '#e8b04a', thread = '#f4ead8', ...style }) {
    sew.lathe([[0, r * 0.7], [0, r], [r * 0.28, r * 1.04], [r * 0.42, r * 0.92], [r * 0.3, r * 0.7], [r * 0.27, 0]], { around: 14, rows: 8, yarn: 'gloss', matrix: matrix.clone().multiply(new THREE.Matrix4().makeRotationX(Math.PI / 2)), colour, least: 1, ...style })
    const h = r * 0.24
    for (const [x, y] of [[1, 1], [1, -1]]) sew.stitches([[vec(-x * h, -y * h, r * 0.33), vec(x * h, y * h, r * 0.33)].map((p) => p.applyMatrix4(matrix))], { radius: r * 0.1, colour: thread, ...style, yarn: 'strands' })
  }

  /** Buttons down the front. */
  buttons(sew, heights, { r = 0.024, angle = 0, ...style } = {}) {
    for (const y of heights) this.button(sew, this.frame(angle, y * this.size, 0.004), r * this.size, { bind: this.torso, ...style })
  }

  /** A patch or a pocket with blanket stitches: `at` is [angle, height], and `half` its half sizes. */
  patch(sew, [angle, y], [w, h], { round = 4, lift = 0.004, thread = '#f4ead8', stitched = true, ...style }) {
    const k = this.size
    const bend = (x, up) => {
      const r = this.on(angle, y * k).setY(0).length()
      return [angle + (x * w * k) / r, (y + up * h) * k]
    }
    const square = (a) => {
      const [c, s] = [Math.cos(a), Math.sin(a)]
      const by = (Math.abs(c) ** round + Math.abs(s) ** round) ** (-1 / round)
      return [c * by, s * by]
    }
    const n = sew.count(24, 8)
    const rings = [[1, 0], [1, 0.7], [0.92, 1], [0, 1.2]]
    const points = rings.map(([r, up]) => Array.from({ length: n + 1 }, (_, i) => {
      const [x, z] = square(((i % n) / n) * TURN)
      return this.on(...bend(x * r, z * r), lift * k + up * 0.007 * k)
    }))
    sew.sheet(points, (i, j) => square((j / n) * TURN).map((v, c) => (v * rings[i][0] * [w, h][c]) / 0.021), { bind: this.torso, ...style })
    if (!stitched) return
    const count = Math.round((w + h) * 100)
    sew.stitches(Array.from({ length: count }, (_, i) => {
      const [x, z] = square((i / count) * TURN)
      return [this.on(...bend(x * 1.08, z * 1.08), (lift + 0.004) * k), this.on(...bend(x * 0.84, z * 0.84), (lift + 0.0095) * k)]
    }), { colour: thread, bind: this.torso })
  }

  /** Blanket stitches along an edge of the coat at a height. */
  hem(sew, y, { long = 0.022, count = 44, lift = 0.004, ...style }) {
    const k = this.size
    sew.stitches(Array.from({ length: count }, (_, i) => {
      const a = (i / count) * TURN
      return [this.on(a, y * k, lift * k), this.on(a + 0.01, (y + long) * k, lift * k)]
    }), { bind: this.torso, ...style })
  }

  /** A soft roll of wool around the coat, for a fur edge or a belt. */
  roll(sew, y, r, { lift = 0, flat = 1, ...style }) {
    const k = this.size
    const ring = Array.from({ length: 19 }, (_, i) => this.on((i / 18) * TURN + Math.PI, y * k, lift * k))
    sew.tube(ring, r * k, { around: 9, rows: 30, flat, up: [0, 1, 0], yarn: 'curls', bind: this.torso, ...style })
  }
}
