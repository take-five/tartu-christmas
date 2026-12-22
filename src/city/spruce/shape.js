import * as THREE from 'three'
import { rng } from '../../random.js'
import { outline } from './size.js'

/** Rows of the texture, from top to bottom. The material draws the last one without the texture: bark on the left, darkness on the right. */
export const ROW = { needles: 0, snowy: 1, hanging: 2, wood: 3 }
export const ROWS = 3
const INSET = 0.004

const SEGMENTS = 3
/** Places across a frond, from its left edge to its right edge. */
const ACROSS = [-1, -0.5, 0, 0.5, 1]
/** Share of the row of hanging twigs that shows the snow on the stem. */
export const LIP = 0.14
const mix = (a, b, t) => a + (b - a) * t
const add = (p, d, k) => p.map((v, i) => v + d[i] * k)

/** Collects the corners of all levels. A near corner knows its place in the far shape. */
class Corners {
  position = []
  normal = []
  uv = []
  color = []
  toFar = []
  near = []
  far = []
  distant = []

  corner(p, normal, [u, v], row, shade, inFar = p) {
    this.position.push(...p)
    this.normal.push(...normal)
    this.uv.push(u, (row + mix(INSET, 1 - INSET, v)) / ROWS)
    this.color.push(shade, shade, shade)
    this.toFar.push(...inFar.map((c, i) => c - p[i]))
    return this.position.length / 3 - 1
  }

  quad(a, b, c, d, { near = true, far = true, distant = far } = {}) {
    if (near) this.near.push(a, b, c, b, d, c)
    if (far) this.far.push(a, b, c, b, d, c)
    if (distant) this.distant.push(a, b, c, b, d, c)
  }

  geometry(index) {
    const used = [...new Set(index)]
    const place = new Map(used.map((from, to) => [from, to]))
    const geometry = new THREE.BufferGeometry()
    for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['color', 3], ['toFar', 3]]) {
      geometry.setAttribute(name, new THREE.Float32BufferAttribute(used.flatMap((i) => this[name].slice(i * size, i * size + size)), size))
    }
    return geometry.setIndex(index.map((i) => place.get(i)))
  }
}

/**
 * One bough: a folded frond, twigs that hang below its stem, and twigs that
 * hang across it. The last ones fill the crown when a bough points at the viewer.
 */
function bough(out, { y, angle, length, rise, sag, width, hang, shade }) {
  const [sin, cos] = [Math.sin(angle), Math.cos(angle)]
  const side = [cos, 0, -sin]
  const stem = (s) => [sin * length * s, y + length * (rise * s - sag * s * s + sag * 0.45 * s ** 4), cos * length * s]
  const [root, tip] = [stem(0), stem(1)]
  const chord = (s) => root.map((v, i) => mix(v, tip[i], s))
  const half = width / 2
  const fold = half * 0.45
  const light = (s) => shade * mix(0.3, 1, s)
  const normal = (across, up) => new THREE.Vector3(sin * 0.55 + side[0] * across, up, cos * 0.55 + side[2] * across).normalize().toArray()
  const edge = (p, k, bend = 1) => add(add(p, side, half * k), [0, -1, 0], fold * Math.abs(k) ** bend)

  const rows = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
    const s = i / SEGMENTS
    return ACROSS.map((k) => out.corner(edge(stem(s), k, 1.8), normal(k * 0.5, 0.8), [s, 0.5 + k / 2], ROW.needles, light(s), edge(chord(s), k)))
  })
  const drop = (s) => hang * mix(0.75, 0.55, s)
  const below = Array.from({ length: SEGMENTS + 1 }, (_, i) => {
    const s = i / SEGMENTS
    // The snow at the top of this row stands above the stem, so a bough has a white ridge from the side and from below.
    return [-LIP, 1].map((k, down) => out.corner(add(stem(s), [0, -1, 0], drop(s) * k), normal(0, 0.15 + 0.5 * (1 - down)), [s, down], ROW.hanging, light(s) * mix(1, 0.7, down), add(chord(s), [0, -1, 0], drop(s) * k)))
  })
  for (let i = 0; i < SEGMENTS; i++) {
    for (let k = 0; k < ACROSS.length - 1; k++) out.quad(rows[i][k], rows[i + 1][k], rows[i][k + 1], rows[i + 1][k + 1], { far: false })
    out.quad(below[i][0], below[i][1], below[i + 1][0], below[i + 1][1], { far: false })
  }
  for (const k of [0, 2]) out.quad(rows[0][k], rows[SEGMENTS][k], rows[0][k + 2], rows[SEGMENTS][k + 2], { near: false, distant: false })
  // From more than 100 m the fold is about two pixels high.
  out.quad(rows[0][0], rows[SEGMENTS][0], rows[0][4], rows[SEGMENTS][4], { near: false, far: false, distant: true })
  out.quad(below[0][0], below[0][1], below[SEGMENTS][0], below[SEGMENTS][1], { near: false })

  const at = 0.66
  const across = [-1, 0, 1].map((k) => [0, 1].map((down) => {
    const place = (p) => add(edge(p, k * 0.8), [0, -1, 0], hang * 0.75 * down + 0.02 * length)
    return out.corner(place(stem(at)), normal(k * 0.4, 0.15), [0.5 + k * 0.5, mix(LIP, 1, down)], ROW.hanging, light(at) * mix(0.9, 0.7, down), place(chord(at)))
  }))
  for (const k of [0, 1]) out.quad(across[k][0], across[k][1], across[k + 1][0], across[k + 1][1], { distant: false })
}

/** A cone with bark, or a dark one that closes the view through the crown. */
function cone(out, { y0, y1, r0, r1, sides, u: [u0, u1], shade }) {
  const ring = Array.from({ length: sides + 1 }, (_, i) => {
    const a = (i / sides) * Math.PI * 2
    const n = [Math.sin(a), 0.1, Math.cos(a)]
    return [[y0, r0, 1], [y1, r1, 0]].map(([y, r, v]) => out.corner([n[0] * r, y, n[2] * r], n, [mix(u0, u1, i / sides), v], ROW.wood, shade))
  })
  for (let i = 0; i < sides; i++) out.quad(ring[i][0], ring[i + 1][0], ring[i][1], ring[i + 1][1])
}

/** `below` is the length of the trunk under the crown, enough for every measured height. */
const KINDS = {
  old: { height: 20, radius: 3.6, whorls: 40, trunk: 0.27, below: 18 },
  young: { height: 7, radius: 1.35, whorls: 24, trunk: 0.08, below: 8 },
}

/** A spruce whose lowest twig ends at height 0 and whose top is at `height`. The trunk goes on below 0. */
export function spruce(kind, seed) {
  const { height, radius, whorls, trunk, below } = KINDS[kind]
  const random = rng(seed)
  const out = new Corners()
  // The core and the trunk come first, because they hide most of the boughs behind them from the shader.
  cone(out, { y0: height * 0.07, y1: height * 0.93, r0: radius * 0.18, r1: 0.01, sides: 6, u: [0.52, 0.98], shade: 0.3 })
  cone(out, { y0: -below, y1: height * 0.985, r0: trunk * (1 + below / height), r1: 0.012, sides: 10, u: [0.02, 0.48], shade: 0.8 })
  const wave = Array.from({ length: 3 }, () => [random.range(1, 3), random() * 6.3, random.range(0.05, 0.12)])
  // One side of the crown gets less light and is thinner. Its direction changes slowly with the height.
  const lobes = (a, t) => wave.reduce((sum, [turns, phase, size], i) => sum + size * Math.sin(a * (i + 1) + phase + t * turns * 6.3), 1)
  const low = []
  for (let w = 0; w < whorls; w++) {
    const t = (w + random.range(-0.25, 0.25)) / whorls
    const count = Math.round(mix(8.5, 4, Math.max(0, t) ** 1.4))
    const turn = w * 2.4
    for (let k = 0; k < count; k++) {
      const level = Math.min(0.975, Math.max(0, t + random.range(-0.5, 0.5) / whorls))
      if (random() < 0.07) continue
      const angle = ((k + random.range(-0.32, 0.32)) / count) * Math.PI * 2 + turn
      const length = radius * (outline(level) * lobes(angle, level) * random.range(0.74, 1.1) + 0.05)
      const top = level ** 1.6
      low.push({
        y: height * mix(0.06, 0.985, level),
        angle,
        length,
        rise: mix(-0.24, 0.55, top) + random.range(-0.1, 0.1),
        sag: mix(0.42, 0.12, top),
        width: length * mix(0.62, 0.8, top),
        hang: Math.min(length * 0.34, height * 0.05) * random.range(0.8, 1.2),
        shade: random.range(0.82, 1),
      })
    }
  }
  // Boughs near the top grow upwards, and the leader is thin.
  for (let k = 0; k < 4; k++) low.push({ y: height * 0.965, angle: k * 1.7, length: height * 0.03, rise: 1.1, sag: 0.1, width: height * 0.016, hang: 0.01, shade: 1 })
  const first = out.position.length
  for (const b of low) bough(out, b)
  settle(out, first, height)
  return { near: out.geometry(out.near), far: out.geometry(out.far), distant: out.geometry(out.distant), height, radius, below }
}

/** Moves the boughs so that the lowest of them ends at 0 in both levels. */
function settle(out, first, height) {
  let lowest = Infinity
  for (let i = first + 1; i < out.position.length; i += 3) lowest = Math.min(lowest, out.position[i], out.position[i] + out.toFar[i])
  // The shift fades towards the top, so the leader stays in its place.
  const lift = (y) => y - lowest * Math.max(0, 1 - Math.max(0, y) / height)
  for (let i = first + 1; i < out.position.length; i += 3) {
    const [near, far] = [lift(out.position[i]), lift(out.position[i] + out.toFar[i])]
    out.position[i] = near
    out.toFar[i] = far - near
  }
}
