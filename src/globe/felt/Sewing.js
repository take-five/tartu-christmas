import * as THREE from 'three'
import { REACH } from '../../people/material.js'
import { rng } from '../../random.js'
import { CHARTS } from './charts.js'
import { DYES, HIDES } from './material.js'
import { YARNS } from './yarns.js'

const TURN = Math.PI * 2
/** The size of one stitch, in metres, and its height as a share of its width. */
export const STITCH = 0.021
const HIGH = 0.8
/** The shares of the points of a close figure for each level. */
const SHARES = [0.84, 0.43, 0.175]
/** Yarns with fibres that stand out, with the usual length of a fibre in metres. */
const FIBRES = { felt: 0.011, knit: 0.009, rib: 0.008, curls: 0.014, strands: 0.012 }
const GREY = '#808080'

const bytes = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16))
export const mix = (a, b, t) => a + (b - a) * t
export const smooth = (a, b, t) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}
export const v3 = (p) => (p.isVector3 ? p : new THREE.Vector3(...p))

/** A smooth way through rows of numbers. `t` goes from 0 to 1. */
export function through(rows, t) {
  const at = t * (rows.length - 1)
  const i = Math.min(rows.length - 2, Math.floor(at))
  const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((k) => rows[Math.max(0, Math.min(rows.length - 1, k))])
  const s = at - i
  return b.map((v, k) => v + 0.5 * s * (c[k] - a[k] + s * (2 * a[k] - 5 * v + 4 * c[k] - d[k] + s * (3 * (v - c[k]) + d[k] - a[k]))))
}

/**
 * Sews one figure of soft pieces into one mesh. Each piece has a `style`:
 * { yarn, colour, dye, second, chart, part, bind, matrix, least }. `colour` is a colour of its own, or a shade when `dye` names a colour of the
 * clothes, see DYES. `bind` is a bone or a function (p) that returns [[bone, weight], ...]. A piece with `least` is only on levels up to that one.
 */
export class Sewing {
  #lists = { position: [], normal: [], uv: [], ink: [], dye: [], fibre: [], skinIndex: [], skinWeight: [], part: [] }
  #index = []
  #random = rng(12)

  /** `bones` are the names of the bones in their order. */
  constructor(bones, level = 0) {
    Object.assign(this, { bones: new Map(bones.map((name, i) => [name, i])), level })
  }

  get triangles() {
    return this.#index.length / 3
  }

  /** The number of parts of a line for this level. */
  count(most, least = 3) {
    return Math.max(least, Math.round(most * SHARES[this.level]))
  }

  /** Adds points as rows of columns. The last column of a closed piece has the place of the first one. */
  sheet(rows, uv, style) {
    const { yarn = 'felt', dye, colour = dye ? GREY : '#ffffff', second = colour, chart = 'plain', part = 'all', bind, matrix, least = 2, kind = 0, inside = false } = style
    if (this.level > least) return
    const [m, n] = [rows.length, rows[0].length]
    const points = rows.map((row) => row.map((p) => (matrix ? v3(p).clone().applyMatrix4(matrix) : v3(p))))
    const base = this.#lists.position.length / 3
    const normals = normalsOf(points, inside)
    const ink = [...bytes(colour), DYES.indexOf(dye ?? 'own') + 8 * YARNS[yarn]]
    const other = [...bytes(second), CHARTS[chart] + 32 * HIDES.indexOf(part)]
    for (let i = 0; i < m; i++) for (let k = 0; k < n; k++) this.#point(points[i][k], normals[i * n + k], uv(i, k), ink, other, bind, kind)
    for (let i = 0; i < m - 1; i++) for (let k = 0; k < n - 1; k++) {
      const [a, b, c, d] = [i * n + k, i * n + k + 1, (i + 1) * n + k, (i + 1) * n + k + 1].map((j) => base + j)
      const add = (...corners) => this.#index.push(...(inside ? corners.reverse() : corners))
      if (points[i][k].distanceToSquared(points[i][k + 1]) > 1e-10) add(a, b, d)
      if (points[i + 1][k].distanceToSquared(points[i + 1][k + 1]) > 1e-10) add(a, d, c)
    }
  }

  #point(p, normal, [u, v], ink, dye, bind, kind, fibre = 0) {
    const l = this.#lists
    l.position.push(p.x / REACH, p.y / REACH, p.z / REACH)
    l.normal.push(normal.x * 127, normal.y * 127, normal.z * 127)
    l.uv.push(u, v)
    l.ink.push(...ink)
    l.dye.push(...dye)
    l.fibre.push(fibre)
    l.part.push(kind)
    const held = (typeof bind === 'function' ? bind(p) : [[bind, 1]]).filter(([, w]) => w > 0.004).sort((a, b) => b[1] - a[1]).slice(0, 4)
    const sum = held.reduce((s, [, w]) => s + w, 0)
    let left = 255
    for (let i = 0; i < 4; i++) {
      const w = i < held.length ? (i === held.length - 1 ? left : Math.round((held[i][1] / sum) * 255)) : 0
      left -= w
      l.skinIndex.push(held[i] ? this.bones.get(held[i][0]) : 0)
      l.skinWeight.push(w)
    }
  }

  /**
   * A round piece around the y axis. `profile` lists rings [y, half width, half depth, forward] from the lower end to the upper one. The seam is at the back.
   * `warp(p, angle, t)` moves a point. An angle of 0 is the front, and it grows to the left of the figure.
   */
  lathe(profile, { around = 24, rows = profile.length * 2, stitches, warp, arc = TURN, turn = 0, ...style }) {
    const rings = profile.map(([y, w, d = w, z = 0]) => [y, w, d, z])
    const [n, m] = [this.count(around, arc < TURN ? 3 : this.level < 2 ? 7 : 6), this.count(rows, Math.min(rows, 3))]
    const widest = Math.max(...rings.map(([, w, d]) => (w + d) / 2))
    const columns = stitches ?? Math.max(4, Math.round((widest * TURN) / STITCH / 8) * 8)
    const high = ((widest * TURN) / columns) * HIGH
    let [length, last] = [0, null]
    const along = []
    const points = Array.from({ length: m + 1 }, (_, i) => {
      const t = i / m
      const ring = through(rings, t)
      if (last) length += Math.hypot(ring[0] - last[0], (ring[1] - last[1] + ring[2] - last[2]) / 2)
      along.push((style.from ?? 0) + length / high)
      last = ring
      return Array.from({ length: n + 1 }, (_, k) => {
        const a = turn - arc / 2 + ((k % n || (arc < TURN ? k : 0)) / n) * arc
        const p = new THREE.Vector3(Math.sin(a) * Math.max(0, ring[1]), ring[0], Math.cos(a) * Math.max(0, ring[2]) + ring[3])
        return warp?.(p, a, t) ?? p
      })
    })
    this.sheet(points, (i, k) => [(k / n) * columns * (arc / TURN), along[i]], style)
    return along.at(-1)
  }

  /** A round ball, or an egg with three half sizes. */
  ball(at, size, { around = 14, rows = 8, ...style } = {}) {
    const [x, y, z] = Array.isArray(size) ? size : [size, size, size]
    const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(style.turned ?? [0, 0, 0]))).setPosition(...at)
    const matrix = style.matrix ? style.matrix.clone().multiply(turn) : turn
    const profile = Array.from({ length: 9 }, (_, i) => [-Math.cos((i / 8) * Math.PI) * y, Math.sin((i / 8) * Math.PI) * x, Math.sin((i / 8) * Math.PI) * z])
    this.lathe(profile, { around, rows, ...style, matrix })
  }

  /** A thick thread or a limb along points. `radius` is a number or a function of the way from 0 to 1. `flat` is the depth as a share of the width. */
  tube(points, radius, { around = 8, rows = points.length * 3, stitches, flat = 1, up = [0, 0, 1], ...style }) {
    const curve = new THREE.CatmullRomCurve3(points.map(v3), false, 'centripetal')
    const [n, m] = [this.count(around, this.level < 2 ? 4 : 3), this.count(rows, this.level < 2 ? 2 : 1)]
    const at = typeof radius === 'function' ? radius : () => radius
    const widest = Math.max(...[0, 0.25, 0.5, 0.75, 1].map(at))
    const columns = stitches ?? Math.max(2, Math.round((widest * TURN) / STITCH / 4) * 4)
    const high = ((widest * TURN) / columns) * HIGH
    const long = curve.getLength()
    const side = v3(up).clone()
    const [way, out] = [new THREE.Vector3(), new THREE.Vector3()]
    // Rings close to the ends make them round.
    const inner = Array.from({ length: m - 1 }, (_, i) => (i + 1) / m)
    const steps = this.level < 2 ? [0, 0.001, ...inner, 0.999, 1] : [0, 0.02, ...inner, 0.98, 1]
    const points3 = steps.map((t, i) => {
      const middle = curve.getPointAt(Math.max(0, Math.min(1, t)))
      curve.getTangentAt(Math.max(0, Math.min(1, t)), way)
      side.addScaledVector(way, -side.dot(way)).normalize()
      out.crossVectors(way, side)
      const isEnd = i === 0 || i === steps.length - 1
      const r = at(t)
      if (isEnd) middle.addScaledVector(way, (i ? 1 : -1) * r * 0.45)
      return Array.from({ length: n + 1 }, (_, k) => {
        const a = ((k % n) / n) * TURN
        const ring = isEnd ? 0 : i === 1 || i === steps.length - 2 ? 0.86 : 1
        return middle.clone().addScaledVector(side, Math.cos(a) * r * flat * ring).addScaledVector(out, -Math.sin(a) * r * ring)
      })
    })
    this.sheet(points3, (i, k) => [(k / n) * columns, (style.from ?? 0) + (steps[i] * long) / high], { ...style, inside: !style.inside })
  }

  /** A flat round patch of felt on a surface. `at(x, y)` gives the place for shares of its size from -1 to 1. */
  patch(at, { thick = 0.006, normal, ...style }) {
    const n = this.count(18, 7)
    const lift = (p, by) => p.clone().addScaledVector(normal, by)
    const rings = [[1, 0], [1.02, 0.6], [0.93, 1], [0.5, 1.15], [0, 1.2]]
    const points = rings.map(([r, h]) => Array.from({ length: n + 1 }, (_, k) => {
      const a = ((k % n) / n) * TURN
      return lift(v3(at(Math.sin(a) * r, Math.cos(a) * r)), h * thick)
    }))
    const size = points[0][0].distanceTo(points[0][Math.floor(n / 2)]) / STITCH / 2
    this.sheet(points, (i, k) => [Math.sin((k / n) * TURN) * size * rings[i][0], Math.cos((k / n) * TURN) * size * rings[i][0]], { ...style, inside: !style.inside })
  }

  /** Short straight stitches of thick thread. Each one is [from, to]. */
  stitches(list, { radius = 0.0032, ...style }) {
    if (this.level > (style.least ?? 0)) return
    for (const [a, b] of list) {
      const middle = v3(a).clone().lerp(v3(b), 0.5)
      this.tube([a, middle, b], radius, { around: 5, rows: 2, stitches: 2, yarn: 'strands', ...style })
    }
  }

  /** Single fibres that stand out of the wool, on the level for a player beside the figure. */
  fuzz(count) {
    if (this.level) return
    const { position: p, normal, uv, ink, dye } = this.#lists
    const names = Object.keys(YARNS)
    const corner = (i) => new THREE.Vector3(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]).multiplyScalar(REACH)
    const facing = (i) => new THREE.Vector3(normal[i * 3], normal[i * 3 + 1], normal[i * 3 + 2]).divideScalar(127)
    const index = this.#index
    const sums = []
    let sum = 0
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i], index[i + 1], index[i + 2]].map(corner)
      if (FIBRES[names[Math.floor(ink[index[i] * 4 + 3] / 8)]]) sum += b.sub(a).cross(c.sub(a)).length()
      sums.push(sum)
    }
    const l = this.#lists
    const random = this.#random
    const copy = (list, size, i) => { for (let k = 0; k < size; k++) list.push(list[i * size + k]) }
    for (let n = 0; n < count; n++) {
      const wanted = random() * sum
      let [low, high] = [0, sums.length - 1]
      while (low < high) {
        const middle = (low + high) >> 1
        if (sums[middle] < wanted) low = middle + 1
        else high = middle
      }
      const corners = [0, 1, 2].map((k) => index[low * 3 + k])
      let [s, t] = [random(), random()]
      if (s + t > 1) [s, t] = [1 - s, 1 - t]
      const at = corner(corners[0]).multiplyScalar(1 - s - t).addScaledVector(corner(corners[1]), s).addScaledVector(corner(corners[2]), t)
      const out = facing(corners[0])
      const side = new THREE.Vector3(random() - 0.5, random() - 0.5, random() - 0.5).cross(out).normalize()
      const lean = side.clone().cross(out).multiplyScalar(random.range(0.3, 1.1))
      const long = FIBRES[names[Math.floor(ink[corners[0] * 4 + 3] / 8)]] * random.range(0.5, 1.5)
      const first = l.position.length / 3
      for (const [aside, far] of [[-0.0008, 0], [0.0008, 0], [0, long]]) {
        const q = at.clone().addScaledVector(side, aside).addScaledVector(lean, far)
        l.position.push(q.x / REACH, q.y / REACH, q.z / REACH)
        l.normal.push(out.x * 127, out.y * 127, out.z * 127)
        copy(uv, 2, corners[0])
        copy(ink, 4, corners[0])
        copy(dye, 4, corners[0])
        l.fibre.push(far)
        l.part.push(0)
        copy(l.skinIndex, 4, corners[0])
        copy(l.skinWeight, 4, corners[0])
      }
      index.push(first, first + 1, first + 2)
    }
  }

  build() {
    const l = this.#lists
    const geometry = new THREE.BufferGeometry()
    const set = (name, array, size, normalized = false) => geometry.setAttribute(name, new THREE.BufferAttribute(array, size, normalized))
    set('position', new Float32Array(l.position), 3)
    set('normal', new Int8Array(four(l.normal)), 4, true)
    set('uv', new Float32Array(l.uv), 2)
    set('ink', new Uint8Array(l.ink), 4)
    set('dye', new Uint8Array(l.dye), 4)
    set('fibre', new Float32Array(l.fibre), 1)
    set('skinIndex', new Uint8Array(l.skinIndex), 4)
    set('skinWeight', new Uint8Array(l.skinWeight), 4, true)
    // Only the code that fits skates and hats reads it. The shader does not, because it already has 16 attributes.
    set('part', new Uint8Array(l.part), 1)
    geometry.setIndex(l.position.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(this.#index, 1) : new THREE.Uint16BufferAttribute(this.#index, 1))
    return geometry
  }
}

/** A graphics chip reads four bytes at once. */
function four(list) {
  const out = []
  for (let i = 0; i < list.length; i += 3) out.push(Math.round(list[i]), Math.round(list[i + 1]), Math.round(list[i + 2]), 0)
  return out
}

/** Soft normals of a sheet. Points at one place share them, so the seam and the ends do not show. */
function normalsOf(points, inside) {
  const [m, n] = [points.length, points[0].length]
  const sums = Array.from({ length: m * n }, () => new THREE.Vector3())
  const [ab, ac, cross] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  const add = (...corners) => {
    const [a, b, c] = corners.map((j) => points[Math.floor(j / n)][j % n])
    cross.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a))
    if (inside) cross.negate()
    for (const j of corners) sums[j].add(cross)
  }
  for (let i = 0; i < m - 1; i++) for (let k = 0; k < n - 1; k++) {
    const a = i * n + k
    add(a, a + 1, a + n + 1)
    add(a, a + n + 1, a + n)
  }
  const share = (list) => {
    const sum = new THREE.Vector3()
    for (const j of list) sum.add(sums[j])
    for (const j of list) sums[j].copy(sum)
  }
  for (let i = 0; i < m; i++) {
    const row = Array.from({ length: n }, (_, k) => i * n + k)
    if (points[i][0].distanceToSquared(points[i][n - 1]) < 1e-10) share([i * n, i * n + n - 1])
    if (points[i].every((p) => p.distanceToSquared(points[i][0]) < 1e-10)) share(row)
  }
  return sums.map((v) => v.normalize())
}
