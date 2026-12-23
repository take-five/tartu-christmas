import * as THREE from 'three'
import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { rng } from '../random.js'
import { bays, facade, lid, ngon, side, skirt, wound } from './classic.js'
import { axes, block, snowOn } from './gothic.js'
import { fence } from './rail.js'

const GREEN = rgb('#23463a')
const SCREEN = rgb('#274d41')
const TRIM = rgb('#2f6a4b')
const WHITE = rgb('#dfe3e6')
const SEAM = rgb('#b9bfc4')
const PLINTH = rgb('#8c8a86')
const GREY = rgb('#8b9094')
const WOOD = rgb('#a08a6c')
const LINTEL = rgb('#5d4a38')
const STEM = rgb('#6b5443')
const SNOW = rgb('#c9d2e0')

const [COURTS, CLUB] = [30248806, 30238603]
export const ids = [COURTS, CLUB]

// Corners of the five courts. The net stands across the middle of the longer sides.
const PITCHES = [
  [[-546.7, -33.1], [-535, -32.4], [-536.5, -7.1], [-548.5, -7.8]],
  [[-533.1, -32.3], [-520.8, -31.6], [-522.5, -6.3], [-534.8, -7]],
  [[-518.3, -31.4], [-506, -30.7], [-507.7, -5.4], [-520, -6.2]],
  [[-516.7, -3.3], [-508.2, -2.7], [-509.3, 13.5], [-517.8, 13]],
  [[-522.7, 1.1], [-523.2, 12.2], [-547.7, 10.9], [-547.2, -0.2]],
]
// Fence along the street from the house to the north. A photo from the street gives the posts and the gate.
const HOUSE = [-552.8, 25.4]
const GATE = [[-552.6, 16.3], [-552.4, 15.2], [-552, 12.9], [-551.6, 10.6]]
const BEHIND = [GATE[3], [-551.2, -5], [-550.4, -38.5], [-503.6, -35], [-505.8, 1], [-507, 16.6]]
const HIGH = 3

export function build(ctx, site) {
  if (site.id === CLUB) clubhouse(ctx, site)
  else courts(ctx, site)
}

/** The courts are closed in winter: snow on the ground, no nets, lamps off. */
function courts(ctx, site) {
  const near = !site.far
  for (const pitch of PITCHES) furniture(ctx, site, pitch)

  const mesh = { high: HIGH, rails: near ? [0.1, 0.7, 0.76, 1.4, 1.46, 2.2, 2.26, HIGH] : [0.1, 1.4, HIGH], step: 0.1, post: near ? 2.6 : 6, thick: 0.009, postThick: 0.04, colour: GREEN, near }
  fence(ctx, site, [HOUSE, GATE[0]], { ...mesh, post: near ? 3 : 6 })
  fence(ctx, site, [BEHIND.at(-1), [-523.5, 18]], { ...mesh, step: 0.3 })
  gate(ctx, site, mesh)
  const plain = { ...mesh, rails: [HIGH - 0.25, HIGH], step: 0 }
  for (const line of [BEHIND, [[-549.5, -4.2], [-519.4, -2.6]]]) {
    fence(ctx, site, line, plain)
    screens(ctx, site, line, near)
  }
  fence(ctx, site, [[-549.3, 13.8], [-507.4, 15.8]], { high: 1.1, rails: near ? [0.1, 0.6, 1.1] : [1.1], step: near ? 0.5 : 0, post: near ? 2.6 : 8, thick: 0.009, postThick: 0.03, colour: GREEN, near })

  for (const p of [[-533.9, -13.5], [-520.3, -11.8]]) mast(ctx, site, p)
  climber(ctx, site, near)
  for (const [z, high, colour] of [[16.9, 1.25, '#3a3e41'], [18, 1.25, '#36564a'], [19, 1.05, '#5f4639']]) bin(ctx, site, [-551.7, z], high, rgb(colour))
  // The board of the cafe has no text here.
  const wall = street(site, 20.7)
  ctx.paint.box(wall, -0.42, 0.42, 1.75, 2.2, 0.03, 0.05, WHITE, { back: true })
}

/** Frame of the street fence at `z`. s runs to the south and d is towards the street. */
function street(site, z) {
  const t = (z - GATE[0][1]) / (HOUSE[1] - GATE[0][1])
  const x = GATE[0][0] + (HOUSE[0] - GATE[0][0]) * t
  return wallFrame([x, z], [0, 1], [-1, 0], site.ground(x, z))
}

/** Net posts, umpire chair and a bench, all with snow. */
function furniture(ctx, site, [a, b, c, d]) {
  const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]
  const [p, q] = [mid(a, d), mid(b, c)]
  const f = axes(p, Math.atan2(q[1] - p[1], q[0] - p[0]), site.ground(...mid(p, q)))
  const length = Math.hypot(q[0] - p[0], q[1] - p[1])
  for (const s of [-0.25, length + 0.25]) {
    block(ctx.metal, f, [s - 0.05, s + 0.05], [-0.05, 0.05], [-0.1, 1.07], GREEN)
    block(ctx.snow, f, [s - 0.06, s + 0.06], [-0.06, 0.06], [1.07, 1.12], SNOW)
    const [x, z] = f.point(s, 0)
    ctx.colliders.push({ x, z, r: 0.1 })
  }
  const s = length + 1
  for (const [ds, dt] of [[0, -0.3], [0.5, -0.3], [0, 0.3], [0.5, 0.3]]) block(ctx.wood, f, [s + ds - 0.03, s + ds + 0.03], [dt - 0.03, dt + 0.03], [-0.1, 1.5], WOOD)
  block(ctx.wood, f, [s - 0.05, s + 0.55], [-0.35, 0.35], [1.42, 1.5], WOOD)
  block(ctx.snow, f, [s - 0.05, s + 0.55], [-0.35, 0.35], [1.5, 1.62], SNOW)
  block(ctx.wood, f, [s + 0.5, s + 0.56], [-0.36, 0.36], [1.49, 2.1], WOOD)
  block(ctx.wood, f, [s, s + 0.4], [1.5, 3.3], [0.38, 0.45], WOOD)
  block(ctx.snow, f, [s, s + 0.4], [1.5, 3.3], [0.45, 0.55], SNOW)
  for (const t of [1.65, 3.1]) block(ctx.wood, f, [s + 0.05, s + 0.35], [t - 0.04, t + 0.04], [-0.1, 0.38], WOOD)
  ctx.colliders.push({ ring: wound(f.ring(s - 0.05, s + 0.55, -0.35, 3.3)) })
}

/** One narrow leaf and two wide leaves of the same mesh. All are closed. */
function gate(ctx, site, mesh) {
  for (let k = 1; k < GATE.length; k++) {
    const [a, b] = [GATE[k - 1], GATE[k]]
    fence(ctx, site, [a, b], { ...mesh, high: HIGH - 0.1, post: 9, rails: [...mesh.rails.slice(0, -1), HIGH - 0.1] })
    for (const h of [0.12, 1.15, HIGH - 0.12]) fence(ctx, site, [a, b], { ...mesh, high: h, rails: [h], step: 0, post: 9, thick: 0.025, collide: false })
  }
  // The latch.
  const [x, z] = GATE[2]
  block(ctx.metal, axes([x, z], 0, site.ground(x, z)), [-0.08, 0.08], [-0.25, 0.25], [1.02, 1.14], GREY)
}

/** Windscreen sheets on the fence. They carry no text. */
function screens(ctx, site, line, near) {
  for (let k = 1; k < line.length; k++) {
    const [a, b] = [line[k - 1], line[k]]
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / (near ? 2.6 : 6)))
    const at = (t, h) => {
      const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      return [x, site.ground(x, z) + h, z]
    }
    const l = Math.hypot(b[0] - a[0], b[1] - a[1])
    const out = [(b[1] - a[1]) / l, 0, -(b[0] - a[0]) / l]
    for (let i = 0; i < n; i++) for (const sign of [1, -1]) {
      const [s, e] = [i / n, (i + 1) / n]
      ctx.fabric.poly([at(s, 0.2), at(e, 0.2), at(e, HIGH - 0.3), at(s, HIGH - 0.3)], out.map((v) => v * sign), SCREEN)
    }
  }
}

/** Tall thin mast with a flat lamp head. The lamps are off. */
function mast(ctx, site, [x, z]) {
  const f = axes([x, z], 0.06, site.ground(x, z))
  block(ctx.metal, f, [-0.06, 0.06], [-0.06, 0.06], [-0.3, 10], GREY)
  block(ctx.metal, f, [-0.95, 0.95], [-0.28, 0.28], [10, 10.14], GREY)
  lid(ctx.metal, wound(f.ring(-0.95, 0.95, -0.28, 0.28)), f.base + 10, GREY, -1)
  block(ctx.snow, f, [-0.93, 0.93], [-0.26, 0.26], [10.14, 10.22], SNOW)
  ctx.colliders.push({ x, z, r: 0.14 })
}

/** Bare stems of the climbing plant on the street fence and over the gate. */
function climber(ctx, site, near) {
  const random = rng(site.id)
  const up = new THREE.Vector3(0, 1, 0)
  const stem = (from, to, r) => {
    const [a, b] = [new THREE.Vector3(...from), new THREE.Vector3(...to)]
    const way = b.clone().sub(a)
    const m = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(up, way.clone().normalize()))
    ctx.wood.add(new THREE.CylinderGeometry(r * 0.8, r, way.length(), 3, 1, true), m.setPosition(a.add(b).multiplyScalar(0.5)), STEM)
  }
  const at = (z, h, d) => street(site, z).at(0, h, d)
  const strand = (points, r) => points.slice(1).forEach((p, k) => stem(at(...points[k]), at(...p), r))
  const jitter = (v) => random.range(-v, v)

  for (const [start, end, r] of near ? [[0, 19.7, 0.035], [0.12, 21.3, 0.022], [0.2, 18.4, 0.02], [0.3, 22.6, 0.014], [0.35, 17.4, 0.013], [0.45, 20.6, 0.012], [0.3, 19.1, 0.01]] : [[0, 20.5, 0.04]]) {
    const n = near ? 11 : 3
    strand(Array.from({ length: n + 1 }, (_, k) => {
      const t = k / n
      return [20 + (end - 20) * t ** 1.5 + (k ? jitter(near ? 0.13 : 0) : 0), HIGH * (k ? start + (1 - start) * t : start), 0.08 + jitter(near ? 0.07 : 0)]
    }), r)
  }
  const [south, north] = [25, 11]
  for (let k = 0; k < (near ? 6 : 1); k++) {
    const n = near ? 28 : 5
    strand(Array.from({ length: n + 1 }, (_, i) => [south + ((north - south) * i) / n, HIGH + 0.05 + jitter(near ? 0.16 : 0), jitter(0.13)]), near ? 0.011 : 0.05)
  }
  if (!near) return
  // Thin ends hang down from the top.
  for (let k = 0; k < 90; k++) {
    const z = random.range(north, south)
    const long = random.range(0.25, 1.1)
    strand([[z, HIGH + 0.05, jitter(0.1)], [z + jitter(0.15), HIGH - long * 0.5, 0.08 + jitter(0.06)], [z + jitter(0.3), HIGH - long, 0.06 + jitter(0.05)]], 0.006)
  }
  for (let z = north; z < south - 0.3; z += random.range(0.35, 0.8)) {
    const long = random.range(0.2, 0.55)
    ctx.snow.box(street(site, z), 0, long, HIGH + 0.07, HIGH + 0.1, -0.05, 0.05, SNOW, { back: true })
  }
}

/** Waste container on wheels with snow on the lid. */
function bin(ctx, site, [x, z], high, colour) {
  const y = site.ground(x, z)
  const f = axes([x, z], 0, y)
  const ring = (s, t) => wound(f.ring(-s, s, -t, t))
  skirt(ctx.paint, ring(0.36, 0.38), y + 0.16, ring(0.42, 0.47), y + high - 0.1, colour)
  block(ctx.paint, f, [-0.45, 0.45], [-0.5, 0.5], [high - 0.1, high], colour)
  block(ctx.snow, f, [-0.44, 0.44], [-0.49, 0.49], [high, high + 0.12], SNOW)
  for (const s of [-0.28, 0.28]) for (const t of [-0.3, 0.3]) block(ctx.metal, f, [s - 0.09, s + 0.09], [t - 0.03, t + 0.03], [0, 0.18], GREY)
  ctx.colliders.push({ ring: ring(0.45, 0.5) })
}

// The house Baeri 6: three volumes with flat roofs. Heights are metres in the height system of the project.
// The photo has the corner at the street 1 m further back than the map.
const WALLS = [[-553, 29.5], HOUSE, [-549.5, 25.2], [-549.4, 21.2], [-539, 21.5], [-538.9, 17.2], [-523.4, 17.9], [-523.8, 29.2], [-537.5, 28.6]]
const ROOFS = [
  { box: [-553.4, -549, 24.95, 30], eaves: 23.45 },
  { box: [-549.9, -538.4, 20.75, 29.3], eaves: 23.2 },
  { box: [-539.4, -522.9, 16.8, 29.7], eaves: 23.6 },
]

/** White panels, dark green trim and flat roofs with a wide overhang. The house is locked and dark. */
function clubhouse(ctx, site) {
  const near = !site.far
  const ring = wound(WALLS)
  const look = { colour: WHITE, frame: TRIM, lit: 0, near, random: rng(site.id), depth: 0.1, builder: ctx.plaster }
  ring.forEach((_, i) => {
    const flat = side(ring, i, 0)
    const l = flat.length
    const along = Array.from({ length: 5 }, (_, k) => {
      const [x, , z] = flat.at((l * k) / 4, 0, 0.2)
      return site.ground(x, z)
    })
    const [low, floor] = [Math.min(...along) - 0.4, Math.max(...along)]
    const wall = side(ring, i, floor)
    const [x, , z] = flat.at(l / 2, 0)
    const top = (x > -539.2 ? ROOFS[2] : x > -549.6 ? ROOFS[1] : ROOFS[0]).eaves - floor
    const toStreet = flat.n[0] < -0.8 && x < -552
    const toCourts = flat.n[1] < -0.8 && l > 6
    const openings = toCourts || (flat.n[1] > 0.8 && l > 6) || flat.n[0] > 0.8
      ? bays(l, Math.max(1, Math.round(l / 2.9)), 0.4).map((s, k) => (toCourts && k === 1 ? { s, w: 1.1, y: 0.1, h: 2.05, door: TRIM } : { s, w: 1.5, y: 0.95, h: 1.15, bars: [1, 0] }))
      : []
    facade(ctx, wall, [0, l], [low - floor, top], openings, look)
    trims(ctx, wall, l, low - floor, top, openings, near)
    if (toStreet) shutter(ctx, wall, near)
    if (near) for (const o of openings) if (!o.door) snowOn(ctx, wall, o.s - o.w / 2, o.s + o.w / 2, o.y, 0, 0.09, 0.05)
  })

  for (const { box: [x0, x1, z0, z1], eaves } of ROOFS) {
    const roof = wound([[x0, z0], [x1, z0], [x1, z1], [x0, z1]])
    lid(ctx.plaster, roof, eaves, WHITE, -1)
    skirt(ctx.plaster, roof, eaves, roof, eaves + 0.2, SEAM)
    skirt(ctx.snow, roof, eaves + 0.2, roof, eaves + 0.38, SNOW)
    lid(ctx.snow, roof, eaves + 0.38, SNOW)
    // Gutter.
    for (let i = 0; i < 4; i++) {
      const e = side(roof, i, eaves)
      ctx.paint.box(e, -0.1, e.length + 0.1, -0.02, 0.09, 0, 0.11, TRIM)
    }
  }
  for (const box of [[-552.9, -549.4, 25.3, 29.5], [-549.4, -537, 21.35, 28.9], [-538.9, -523.5, 17.5, 29]]) {
    const [x0, x1, z0, z1] = box
    ctx.colliders.push({ ring: wound([[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) })
  }
}

/** Green corner strips and foot board, a grey plinth, and seams between the wall panels. */
function trims(ctx, wall, l, low, top, openings, near) {
  ctx.plaster.box(wall, 0, l, low, 0.12, 0, 0.04, PLINTH)
  for (const s of [0, l - 0.09]) ctx.paint.box(wall, s, s + 0.09, 0.12, top, 0, 0.03, TRIM)
  let from = 0
  for (const o of [...openings.filter((o) => o.door), null]) {
    const to = o ? o.s - o.w / 2 : l
    ctx.paint.box(wall, from, to, 0.12, 0.34, 0, 0.05, TRIM)
    if (o) from = o.s + o.w / 2
  }
  if (!near) return
  for (let s = 1.25; s < l - 0.4; s += 1.25) {
    if (openings.some((o) => Math.abs(o.s - s) < o.w / 2 + 0.05)) continue
    ctx.plaster.box(wall, s - 0.008, s + 0.008, 0.34, top, 0, 0.006, SEAM)
  }
}

/** Wide closed shutter to the street with a green frame, and an oval plate without a number. */
function shutter(ctx, wall, near) {
  const corner = (HOUSE[0] - wall.at(0, 0)[0]) * wall.r[0] + (HOUSE[1] - wall.at(0, 0)[2]) * wall.r[1]
  const s = (d) => (corner > 1 ? corner - d : d)
  const box = (builder, d0, d1, y0, y1, out, colour) => builder.box(wall, Math.min(s(d0), s(d1)), Math.max(s(d0), s(d1)), y0, y1, 0, out, colour)
  box(ctx.paint, 0.95, 3.75, 0.12, 2.5, 0.07, TRIM)
  box(ctx.paint, 1.03, 3.67, 0.12, 2.42, 0.075, WHITE)
  box(ctx.wood, 1.03, 3.67, 2.24, 2.42, 0.1, LINTEL)
  if (!near) return
  for (const [size, out, colour] of [[1, 0.02, WHITE], [0.88, 0.026, TRIM]]) {
    ctx.paint.poly(ngon([0, 0], size, 20).map(([a, b]) => wall.at(s(0.5) + a * 0.27, 2.85 + b * 0.15, out)), [wall.n[0], 0, wall.n[1]], colour)
  }
}
