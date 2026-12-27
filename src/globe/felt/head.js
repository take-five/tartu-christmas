import * as THREE from 'three'
import { mix, smooth } from './Sewing.js'

const TURN = Math.PI * 2
const HALF = Math.PI / 2
const vec = (...p) => new THREE.Vector3(...p)
const { sin, cos } = Math

/**
 * A large soft head. Directions are `az`, 0 at the front and growing to the left of the figure, and `el`, 0 at the middle and growing upwards.
 * `r` is [half width, half height, half depth].
 */
export class Head {
  constructor(centre, r) {
    Object.assign(this, { centre, r, bind: 'Head' })
    /** Everything is made for a head of this width. */
    this.size = r[0] / 0.285
  }

  /** A place on the head, or `lift` above it. Cheeks are a little wider than the forehead. */
  on(az, el, lift = 0) {
    const [w, h, d] = this.r
    const full = 1 + 0.045 * sin(-el * 1.6)
    return vec(sin(az) * cos(el) * (w * full + lift), sin(el) * (h + lift), cos(az) * cos(el) * (d * full + lift)).add(this.centre)
  }

  out(az, el) {
    const [w, h, d] = this.r
    return vec((sin(az) * cos(el)) / w, sin(el) / h, (cos(az) * cos(el)) / d).normalize()
  }

  /** A frame on the head: x to the left, y up and z out. */
  frame(az, el, lift = 0, roll = 0) {
    const z = this.out(az, el)
    const x = vec(0, 1, 0).cross(z).normalize()
    const m = new THREE.Matrix4().makeBasis(x, z.clone().cross(x), z).setPosition(this.on(az, el, lift))
    return roll ? m.multiply(new THREE.Matrix4().makeRotationZ(roll)) : m
  }

  /** A line on the head through [az, el] points. */
  line(points, lift = 0) {
    return points.map(([az, el, more = 0]) => this.on(az, el, lift + more))
  }

  skull(sew, style) {
    const rows = Array.from({ length: 15 }, (_, i) => -HALF + (i / 14) * Math.PI)
    const n = sew.count(36, 9)
    const m = sew.count(20, 6)
    const points = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, k) => this.on(((k % n) / n) * TURN + Math.PI, mix(rows[0], rows.at(-1), i / m))))
    sew.sheet(points, (i, k) => [(k / n) * 80, (i / m) * 50], { bind: 'Head', ...style })
  }

  /** Two eyes: buttons with a thread, or beads. `white` puts a round piece of light felt below them. */
  eyes(sew, { az = 0.36, el = 0.02, r = 0.036, kind = 'bead', colour = '#17131a', thread = '#f4ead8', white, tall = 1, lashes }) {
    const k = r * this.size
    for (const side of [-1, 1]) {
      const m = this.frame(side * az, el, white ? 0.007 * this.size : 0.001)
      if (white) {
        const below = this.frame(side * az, el)
        const normal = vec(0, 0, 1).transformDirection(below)
        const big = k * white.big
        sew.patch((x, y) => this.on(side * az + (x * big) / this.r[0], el + (y * big * (white.tall ?? 1)) / this.r[1]), { normal, thick: 0.007 * this.size, colour: white.colour, bind: 'Head' })
      }
      if (kind === 'button') {
        const face = m.clone().multiply(new THREE.Matrix4().makeRotationX(HALF))
        sew.lathe([[0, k * 0.8], [0, k * 1.05], [k * 0.3, k * 1.12], [k * 0.46, k * 0.98], [k * 0.3, k * 0.74], [k * 0.26, 0]], { around: 16, rows: 9, yarn: 'gloss', matrix: face, colour, bind: 'Head' })
        const h = k * 0.3
        for (const [x, y] of [[1, 1], [1, -1]]) sew.stitches([[vec(-x * h, -y * h, k * 0.34).applyMatrix4(m), vec(x * h, y * h, k * 0.34).applyMatrix4(m)]], { radius: k * 0.11, colour: thread, bind: 'Head' })
      } else sew.ball([0, 0, k * 0.12], [k, k * tall, k * 0.62], { around: 22, rows: 10, yarn: 'gloss', matrix: m, colour, bind: 'Head' })
      if (lashes) for (const [x, y] of [[0.75, 0.95], [1.1, 0.6], [1.25, 0.15]]) sew.stitches([[vec(side * x * k * 0.8, y * k * tall * 0.85, k * 0.3).applyMatrix4(m), vec(side * x * k * 1.25, y * k * tall * 1.35, k * 0.12).applyMatrix4(m)]], { radius: k * 0.075, colour: '#2a1a1c', bind: 'Head' })
    }
  }

  /** An embroidered mouth: single stitches of thick thread along a line. */
  mouth(sew, { el = -0.42, wide = 0.27, smile = 0.13, colour = '#8c2f34', radius = 0.0048, open, lift = 0.002, count = 6 } = {}) {
    if (open) {
      const m = this.frame(0, el, 0.001)
      const normal = vec(0, 0, 1).transformDirection(m)
      sew.patch((x, y) => this.on((x * open) / this.r[0], el + (y * open * 1.15) / this.r[1]), { normal, thick: 0.004, colour, bind: 'Head' })
      return
    }
    const at = (t) => this.on(t * wide, el + smile * t * t, lift)
    const bind = 'Head'
    if (sew.level) return sew.tube([-1, -0.5, 0, 0.5, 1].map(at), radius * 1.3 * this.size, { around: 4, rows: 4, colour, bind, least: 1 })
    sew.stitches(Array.from({ length: count }, (_, i) => [at(-1 + (i / count) * 2 + 0.02), at(-1 + ((i + 1) / count) * 2 - 0.02)]), { radius: radius * this.size, colour, bind })
    for (const side of [-1, 1]) sew.stitches([[this.on(side * (wide + 0.03), el + smile * 1.35, lift), this.on(side * (wide - 0.02), el + smile * 0.55, lift)]], { radius: radius * this.size, colour, bind })
  }

  cheeks(sew, { az = 0.66, el = -0.3, r = 0.05, colour = '#e58a7c', stitched = true } = {}) {
    for (const side of [-1, 1]) {
      const at = (x, y, lift = 0) => this.on(side * az + (x * r * this.size) / this.r[0], el + (y * r * 0.85 * this.size) / this.r[1], lift)
      const normal = this.out(side * az, el)
      sew.patch(at, { normal, thick: 0.005 * this.size, colour, bind: 'Head' })
      if (stitched) sew.stitches(Array.from({ length: 11 }, (_, i) => (i / 11) * TURN).map((a) => [at(sin(a) * 1.12, cos(a) * 1.12, 0.002), at(sin(a) * 0.8, cos(a) * 0.8, 0.0075)]), { radius: 0.0022 * this.size, colour: '#fbe3cf', bind: 'Head' })
    }
  }

  nose(sew, { el = -0.14, r = 0.042, size = [1, 0.9, 1], colour = '#d9776a', yarn = 'felt', lift = 0.3, ...style } = {}) {
    const k = r * this.size
    sew.ball(this.on(0, el, k * lift).toArray(), size.map((s) => s * k), { around: 18, rows: 10, colour, yarn, bind: 'Head', ...style })
  }

  brows(sew, { az = 0.36, el = 0.33, wide = 0.13, tilt = 0, r = 0.011, ...style }) {
    for (const side of [-1, 1]) sew.tube([-1, 0, 1].map((t) => this.on(side * (az + t * wide), el + (t ? -0.02 : 0.03) + t * tilt, 0.006 * this.size)), (t) => r * this.size * (1.1 - 0.5 * Math.abs(t - 0.5)), { around: 6, rows: 4, yarn: 'strands', bind: 'Head', least: 1, ...style })
  }

  /** Ears of felt with a lighter inside: [az, el], half sizes [wide, high, thick], and how far they turn out. */
  ears(sew, { az = 1.1, el = 0.75, size = [0.08, 0.1, 0.03], inner, roll = 0.3, point = 0, yarn = 'felt', ...style }) {
    for (const side of [-1, 1]) {
      const k = this.size
      const at = this.on(side * az, el, size[1] * 0.55 * k)
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.12, side * 0.35, -side * roll)).setPosition(at)
      const form = (grow, z) => (p, a, t) => {
        const up = t * 2 - 1
        const by = point ? 1 - point * smooth(-0.4, 1, up) : 1
        // A hollow in the front of the ear.
        const hollow = p.z > 0 && z === 0 ? -0.6 * size[2] * k * (1 - (p.x / (size[0] * k)) ** 2) * (1 - up * up) : 0
        return p.set(p.x * by * grow, p.y * grow, p.z * (1 - 0.3 * point) + hollow + z)
      }
      const profile = (s) => Array.from({ length: 9 }, (_, i) => (i / 8) * Math.PI).map((a) => [-cos(a) * size[1] * k * s, sin(a) * size[0] * k * s, sin(a) * size[2] * k])
      sew.lathe(profile(1), { around: 20, rows: 10, warp: form(1, 0), matrix: m, bind: 'Head', yarn, ...style })
      if (inner) sew.lathe(profile(0.68).map(([y, w, d]) => [y - 0.01 * k, w, d * 0.4]), { around: 10, rows: 6, warp: form(1, size[2] * k * 0.36), matrix: m, bind: 'Head', colour: inner, least: 1 })
    }
  }

  /** A cap of woollen hair. `edge(az)` is the height of its lower edge, `lift` its thickness, and `cap` the height from which a hat presses it flat. */
  hair(sew, { edge = (az) => mix(0.62, -0.62, smooth(0.5, 1.6, Math.abs(az))), lift = 0.026, scallop = 0.05, cap = 9, ...style } = {}) {
    const [n, m] = [sew.count(32, 10), sew.count(9, 4)]
    const k = this.size
    const strands = 56
    const lock = (az) => Math.abs(sin(az * 11))
    const rows = Array.from({ length: m + 2 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => {
      const az = ((j % n) / n) * TURN - Math.PI
      const low = edge(az) - scallop * lock(az)
      // The last row turns in to the skin.
      const t = Math.min(1, i / m)
      const el = mix(HALF, low, t)
      const full = lift * (0.75 + 0.25 * lock(az)) + 0.008 * sin(t * Math.PI)
      return this.on(az, el, (i > m ? -0.004 : mix(full, 0.005, smooth(cap - 0.2, cap + 0.04, el))) * k)
    }))
    sew.sheet(rows, (i, j) => [(j / n) * strands, (i / m) * 18], { yarn: 'strands', dye: 'hair', part: 'all', bind: 'Head', ...style, inside: true })
  }

  /** Thick locks of wool along lines of [az, el, lift] points. */
  locks(sew, lines, r, style = {}) {
    for (const line of lines) sew.tube(this.line(line, r * this.size * 0.5), (t) => r * this.size * (1.05 - 0.45 * t), { around: 7, rows: 6, stitches: 8, yarn: 'strands', dye: 'hair', bind: 'Head', ...style })
  }

  /** A braid of three strands through points in the space of the figure, with a bow at its end. */
  braid(sew, points, r, { bow = '#c8323c', bind = 'Head', ...style } = {}) {
    const curve = new THREE.CatmullRomCurve3(points)
    const long = curve.getLength()
    const turns = long / (r * 3.6)
    const count = Math.max(6, Math.round(turns * 5))
    const k = r * 0.62
    for (let s = 0; s < 3; s++) {
      const line = Array.from({ length: count + 1 }, (_, i) => {
        const t = i / count
        const a = t * turns * Math.PI + (s / 3) * TURN
        const way = curve.getTangentAt(t)
        const x = vec(way.y, -way.x, 0).normalize()
        const z = x.clone().cross(way)
        return curve.getPointAt(t).addScaledVector(x, sin(a) * r * 0.62).addScaledVector(z, sin(a * 2) * r * 0.34)
      })
      sew.tube(line, (t) => k * (1.05 - 0.25 * t), { around: 6, rows: count * 2, stitches: 8, yarn: 'strands', dye: 'hair', bind, ...style })
    }
    const end = points.at(-1)
    const way = curve.getTangentAt(1)
    for (let i = 0; i < 5; i++) sew.tube([end, end.clone().addScaledVector(way, r * 1.1).add(vec((i - 2) * r * 0.25, 0, 0)), end.clone().addScaledVector(way, r * 2.1).add(vec((i - 2) * r * 0.42, 0, 0))], r * 0.24, { around: 5, rows: 3, stitches: 4, yarn: 'strands', dye: 'hair', bind, least: 1, ...style })
    if (bow) sew.ball(end.toArray(), [r * 0.95, r * 0.42, r * 0.95], { around: 10, rows: 5, yarn: 'strands', colour: bow, bind })
  }

  /** A beard of thick locks around the chin. */
  beard(sew, { from = 1.25, long = 0.2, r = 0.03, rows = 2, moustache = true, colour = '#efe7d8', ...style } = {}) {
    const mine = { yarn: 'strands', colour, bind: 'Head', ...style }
    for (let row = 0; row < rows; row++) {
      const n = (sew.level > 1 ? 5 : sew.level ? 7 : 11) - row
      for (let i = 0; i < n; i++) {
        const s = n > 1 ? (i / (n - 1)) * 2 - 1 : 0
        const az = s * from * (1 - row * 0.12)
        const top = this.on(az, -0.42 - 0.16 * (1 - Math.abs(s)) + 0.28 * Math.abs(s) ** 2 - row * 0.1, (0.012 + (rows - row) * 0.013) * this.size)
        const drop = long * (1 - 0.55 * s * s) * (1 - row * 0.22) * this.size * (0.92 + 0.16 * ((i * 7) % 3) / 2)
        const thick = r * this.size * (sew.level ? 1.5 : 1)
        const out = vec(sin(az), 0, cos(az))
        const p = [top, top.clone().add(vec(0, -drop * 0.45, 0)).addScaledVector(out, 0.03), top.clone().add(vec(-s * 0.02, -drop * 0.85, 0)).addScaledVector(out, 0.022), top.clone().add(vec(-s * 0.035 + 0.012 * ((i % 2) * 2 - 1), -drop, 0)).addScaledVector(out, 0.045)]
        sew.tube(p, (t) => thick * (1.05 - 0.55 * t * t), { around: 7, rows: 8, stitches: 8, ...mine })
      }
    }
    if (moustache) for (const side of [-1, 1]) for (let i = 0; i < 2; i++) sew.tube(this.line([[side * 0.02, -0.27 - i * 0.07, 0.03], [side * 0.24, -0.35 - i * 0.07, 0.036], [side * 0.46, -0.31 - i * 0.05, 0.026], [side * 0.56, -0.2 - i * 0.03, 0.03]]), (t) => (0.027 - 0.016 * t) * this.size, { around: 7, rows: 8, stitches: 8, ...mine })
  }

  /** Round wire glasses. */
  glasses(sew, { az = 0.37, el = 0.02, r = 0.066, colour = '#c9a04a', wire = 0.006 } = {}) {
    const k = this.size
    const mine = { yarn: 'gloss', colour, bind: 'Head', least: 1 }
    for (const side of [-1, 1]) {
      const m = this.frame(side * az, el, 0.034 * k)
      sew.tube(Array.from({ length: 17 }, (_, i) => (i / 16) * TURN).map((a) => vec(sin(a) * r * k, cos(a) * r * k, 0).applyMatrix4(m)), wire * k, { around: 5, rows: 22, up: [0, 0, 1], ...mine })
      sew.tube([vec(side * r * k, 0, 0).applyMatrix4(m), this.on(side * 1.1, el + 0.03, 0.022 * k), this.on(side * 1.6, el, 0.012 * k)], wire * k, { around: 4, rows: 5, ...mine })
    }
    sew.tube([-1, 0, 1].map((t) => this.on(t * (az - (r * k) / this.r[0] + 0.02), el + 0.05 * (1 - t * t), 0.036 * k)), wire * k, { around: 5, rows: 4, ...mine })
  }

  /** The frame of a hat: its origin is on the head at the height `el`, and it leans by `tilt` to the back and `roll` to the side. */
  hatFrame(el, tilt = -0.14, roll = 0) {
    const y = sin(el) * this.r[1]
    return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, 0, roll)).setPosition(this.centre.x, this.centre.y + y, this.centre.z - 0.012 * this.size)
  }

  /** The half sizes of the head at a height above the frame of a hat. */
  girth(el, y, lift = 0) {
    const [w, h, d] = this.r
    const s = Math.max(-1, Math.min(1, sin(el) + y / h))
    const by = Math.sqrt(1 - s * s)
    return [w * by * (1 - 0.03 * s) + lift, d * by * (1 - 0.03 * s) + lift]
  }

  /**
   * A knitted hat with a folded ribbed edge. `peak` lists more rings [up, half width, back, aside] above the head for a long or a pointed hat.
   * The result is the frame and the top, for a pompon.
   */
  hat(sew, { el = 0.3, tilt = -0.14, roll = 0, high = 0.05, thick = 0.026, edge = {}, peak, stitches = 80, full = 0, ...style }) {
    const k = this.size
    const matrix = this.hatFrame(el, tilt, roll)
    const mine = { part: 'hat', yarn: 'knit', dye: 'hat', bind: 'Head', matrix, stitches, ...style }
    const top = this.r[1] * (1 - sin(el)) + high * k
    const lift = thick * k
    const ring = (y, more = 0) => [y, ...this.girth(el, y, lift + more)]
    const dome = [0, 0.2, 0.4, 0.58, 0.74, 0.87, 0.96, 1].map((t) => {
      const y = t * top
      const [w, d] = this.girth(el, Math.min(y, top - high * k - 0.002) * (1 - 0.1 * t), lift + full * k * sin(t * Math.PI))
      const close = t > 0.55 ? Math.sqrt(Math.max(0, 1 - ((t - 0.55) / 0.45) ** 2)) : 1
      return [y, Math.max(w, 0) * close, Math.max(d, 0) * close]
    })
    if (!peak) sew.lathe(dome, { around: 26, rows: 14, ...mine })
    else {
      const low = dome.slice(0, 3)
      const all = [...low.map(([y, w, d]) => [y, w, d, 0, 0]), ...peak.map(([y, w, back = 0, aside = 0]) => [y * k + low.at(-1)[0], w * k, w * k, -back * k, aside * k])]
      const count = all.length - 1
      sew.lathe(all.map(([y, w, d, z]) => [y, w, d, z]), {
        around: 24, rows: 20, ...mine,
        warp: (p, a, t) => {
          const at = t * count
          const i = Math.min(count - 1, Math.floor(at))
          p.x += mix(all[i][4], all[i + 1][4], at - i)
          return p
        },
      })
    }
    if (edge) sew.lathe([[-0.012, ...ring(-0.012, -0.012).slice(1)], [-0.02, ...ring(-0.02, 0.006).slice(1)], [0.0, ...ring(0, 0.018).slice(1)], [0.045, ...ring(0.045 * k, 0.017).slice(1)], [0.066, ...ring(0.066 * k, 0.008).slice(1)], [0.064, ...ring(0.064 * k, -0.004).slice(1)]].map(([y, ...r]) => [y * k, ...r]), { around: 26, rows: 8, ...mine, yarn: 'rib', chart: 'plain', ...edge })
    const [y, , back = 0, aside = 0] = peak?.at(-1) ?? [0]
    return { matrix, tip: peak ? vec(aside * k, y * k + dome[2][0], -back * k).applyMatrix4(matrix) : vec(0, top, 0).applyMatrix4(matrix) }
  }

  /** A ball of short wool. */
  pompon(sew, at, r = 0.07, style = {}) {
    sew.ball(at.toArray(), r * this.size, { around: 14, rows: 9, yarn: 'curls', bind: 'Head', part: 'hat', ...style })
  }
}
