import * as THREE from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { rgb } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { lid, wound } from './classic.js'
import { axes, block, pierced, reveal } from './gothic.js'
import { fence } from './rail.js'
import { strip, walkway } from './walkway.js'

const ROCK = rgb('#8b8379')
const GRANITE = rgb('#a3a09c')
const DARK = rgb('#4b4640')
const IRON = rgb('#25272a')
const WOOD = rgb('#9a7b56')
const SNOW = rgb('#c9d2e0')

const BRIDGES = { 158522442: { half: 1.25, camber: 1.15, over: 0 }, 967538186: { half: 1.1, camber: 0.25, over: 0.3 } }
const [STONE, SUMMIT, VIEWPOINT] = [448306424, 429770736, 1162525541]

/** The two rock bridges known as the Bridge of Sighs, the sacrificial stone, the hill top and the viewpoint. */
export const ids = [...Object.keys(BRIDGES).map(Number), STONE, SUMMIT, VIEWPOINT]

const line = (site) => {
  const { half, camber, over } = BRIDGES[site.id]
  return walkway({ ...site, ring: [site.ring[0], site.ring.at(-1)] }, { shift: 0, half, camber, over })
}
export const deck = (site) => (BRIDGES[site.id] ? line(site).deck : null)

export function build(ctx, site) {
  if (BRIDGES[site.id]) rockBridge(ctx, site)
  else if (site.id === STONE) sacrificialStone(ctx, site)
  else if (site.id === SUMMIT) summit(ctx, site)
  else viewpoint(ctx, site)
}

/** Uneven boulder. `flat` cuts its top, `square` makes it less round, and `smooth` hides the facets. */
function boulder(ctx, [x, y, z], [sx, sy, sz], random, colour, { detail = 1, flat = 2, rough = 0.3, square = 0.85, smooth = false, turn = random() * 6 } = {}) {
  let g = new THREE.IcosahedronGeometry(1, detail)
  if (smooth) {
    g.deleteAttribute('normal')
    g.deleteAttribute('uv')
    g = mergeVertices(g, 1e-3)
  }
  const p = g.attributes.position
  const [a, b, c] = [random() * 6, random() * 6, random() * 6]
  for (let i = 0; i < p.count; i++) {
    const [u, v, w] = [p.getX(i), p.getY(i), p.getZ(i)].map((e) => Math.sign(e) * Math.abs(e) ** square)
    const k = 1 + rough * (Math.sin(u * 3.1 + a) + Math.sin(v * 3.7 + b) + Math.sin(w * 2.9 + c)) * 0.7
    p.setXYZ(i, u * k, Math.min(flat, v * k), w * k)
  }
  g.scale(sx, sy, sz)
  g.computeVertexNormals()
  ctx.plaster.add(g, new THREE.Matrix4().makeRotationY(turn).setPosition(x, y, z), colour)
}

function rockBridge(ctx, site) {
  const near = !site.far
  const random = rng(site.id)
  const { f, length, level } = line(site)
  const { half } = BRIDGES[site.id]
  const n = near ? 8 : 4
  for (let k = 0; k < n; k++) {
    strip(ctx.plaster, f, [(length * k) / n, (length * (k + 1)) / n], [-half, half], (s) => level(s) - 0.28, level, ROCK, { top: ctx.snow, topColour: SNOW })
  }
  const m = length / 2
  const ground = Math.min(site.ground(...f.point(m, -half - 0.5)), site.ground(...f.point(m, half + 0.5)))
  const rise = Math.max(0.55, Math.min(1.1, level(m) - ground - 0.55))
  const arch = { s: m, w: Math.min(3, length * 0.45), y: ground - 0.2, h: 0.2, rise, arc: near ? 8 : 4 }
  const top = (s) => level(s) - 0.1
  const breaks = Array.from({ length: n - 1 }, (_, k) => (length * (k + 1)) / n)
  for (const wall of [f.south(-half), f.north(half)]) pierced(ctx.plaster, wall, [0, length], [ground - 0.8, top], [arch], ROCK, breaks)
  reveal(ctx.plaster, f.south(-half), arch, half * 2, DARK, { sill: false })

  // Rough rocks make the parapets and cover the sides.
  const step = near ? 0.62 : 1.5
  for (const side of [-1, 1]) {
    for (let s = 0.2; s < length; s += step) {
      const size = near ? random.range(0.3, 0.46) : 0.7
      boulder(ctx, f.at(s, side * (half + 0.12), level(s) + random.range(0.05, 0.3)), [size, size * random.range(0.8, 1.3), size * 0.85], random, random() < 0.3 ? GRANITE : ROCK, { detail: near ? 1 : 0 })
      if (!near || Math.abs(s - m) < arch.w / 2 + 0.2) continue
      const y = site.ground(...f.point(s, side * (half + 0.2)))
      if (level(s) - y > 0.5) boulder(ctx, f.at(s, side * (half + 0.1), (level(s) + y) / 2), [0.42, (level(s) - y) * 0.4, 0.3], random, ROCK)
    }
    ctx.colliders.push({ ring: wound(f.ring(0, length, side * (half + 0.2) - 0.28, side * (half + 0.2) + 0.28)) })
  }
  if (site.id === 967538186) steps(ctx, site, near)
}

/** Concrete steps from the bridge up to the top of the hill. */
function steps(ctx, site, near) {
  const [a, b] = [[-500.4, -121.1], [-503.5, -120.4]]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const f = axes(a, Math.atan2(b[1] - a[1], b[0] - a[0]))
  const n = 9
  const [y0, y1] = [site.ground(...a), site.ground(...b)]
  for (let k = 0; k < n; k++) {
    const y = y0 + ((y1 - y0) * (k + 1)) / n
    const s = [(length * k) / n, (length * (k + 1)) / n]
    block(ctx.plaster, f, s, [-0.9, 0.9], [y - 0.5, y], GRANITE)
    block(ctx.snow, f, [s[0] + 0.06, s[1]], [-0.85, 0.85], [y, y + 0.04], SNOW)
  }
  fence(ctx, site, [f.point(0, 1), f.point(length, 1)], { high: 0.95, rails: [0.5, 0.95], post: 1.5, colour: IRON, near })
}

/** Granite boulder with cup marks, and a low stone beside it. */
function sacrificialStone(ctx, site) {
  const near = !site.far
  const [x, z] = site.ring[0]
  const random = rng(site.id)
  const base = site.ground(x, z)
  boulder(ctx, [x, base + 0.42, z], [1.25, 0.72, 0.95], random, GRANITE, { detail: near ? 4 : 1, flat: 0.62, rough: 0.1, square: 0.62, smooth: true, turn: 0.4 })
  const cup = (dx, dz, r, y = 0.875) => {
    const ring = Array.from({ length: near ? 14 : 6 }, (_, k) => {
      const a = (k / (near ? 14 : 6)) * Math.PI * 2
      return [x + dx + Math.cos(a) * r, z + dz + Math.sin(a) * r * 0.8]
    })
    lid(ctx.plaster, ring, base + y, DARK)
    lid(ctx.snow, ring.map(([px, pz]) => [px * 0.45 + (x + dx) * 0.55, pz * 0.45 + (z + dz) * 0.55]), base + y + 0.008, SNOW)
  }
  for (const c of [[-0.35, 0.25, 0.16], [0.42, 0.12, 0.17], [0.02, -0.32, 0.1], [-0.5, -0.2, 0.08], [0.2, 0.4, 0.07]]) cup(...c)
  const f = axes([x - 0.5, z + 1.45], 0.1, base)
  block(ctx.plaster, f, [-0.42, 0.42], [-0.26, 0.26], [-0.2, 0.16], GRANITE)
  block(ctx.snow, f, [-0.4, 0.4], [-0.02, 0.24], [0.16, 0.2], SNOW)
  ctx.colliders.push({ x, z, r: 1.15 })
}

/** The direction from the top to the steps of the map. */
const FROM_STEPS = 2.94

/** Wooden railing around the top of the hill, with a way in from the steps, and a bench. */
function summit(ctx, site) {
  const [x, z] = site.ring[0]
  const at = (a, r) => [x + Math.cos(a) * r, z + Math.sin(a) * r]
  const arc = Array.from({ length: 10 }, (_, k) => at(FROM_STEPS + 0.59 + (k / 9) * 5.1, 3.3))
  fence(ctx, site, arc, { high: 1.05, rails: [0.35, 0.7, 1.05], post: 2.2, thick: 0.045, colour: WOOD, near: true, builder: ctx.wood })
  bench(ctx, site, at(0.2, 2.1), 0.2 - Math.PI / 2)
}

/** Railing and benches on the edge of the hill, with a view to the north-east. */
function viewpoint(ctx, site) {
  const [x, z] = site.ring[0]
  fence(ctx, site, [[x - 4.2, z - 0.4], [x - 1.4, z - 1.6], [x + 1.4, z - 1.6], [x + 4.2, z - 0.4]], { high: 1.05, rails: [0.4, 1.05], step: 0.14, post: 1.6, colour: IRON, near: !site.far })
  for (const s of [-1.6, 1.6]) bench(ctx, site, [x + s, z + 0.9], 0)
}

function bench(ctx, site, [x, z], angle) {
  const f = axes([x, z], angle, site.ground(x, z))
  for (const s of [-0.65, 0.65]) block(ctx.metal, f, [s - 0.03, s + 0.03], [-0.2, 0.22], [-0.1, 0.42], IRON)
  for (const t of [-0.17, -0.02, 0.13]) block(ctx.wood, f, [-0.85, 0.85], [t - 0.06, t + 0.06], [0.42, 0.46], WOOD)
  for (const y of [0.6, 0.76]) block(ctx.wood, f, [-0.85, 0.85], [-0.27, -0.23], [y, y + 0.1], WOOD)
  block(ctx.snow, f, [-0.83, 0.83], [-0.22, 0.18], [0.46, 0.54], SNOW)
  ctx.colliders.push({ ring: wound(f.ring(-0.85, 0.85, -0.27, 0.22)) })
}
