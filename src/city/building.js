import * as THREE from 'three'
import { rgb } from '../geo/MeshBuilder.js'
import { edge, inside, offset, simplify } from '../geo/polygon.js'
import { COARSE_GRID, FINE_GRID, roofFaces, roofHeight } from '../geo/roof.js'
import { rng } from '../random.js'
import { locate, heading } from '../square/layout.js'
import { gable, moulding, opening, wallOf, windowFrame, windowTrim } from './facade.js'
import { streetInFront } from './street.js'
import { styleOf } from './styles.js'

export const SNOW = rgb('#c9d2e0')
const PLINTH = rgb('#77746d')
const PIPE = rgb('#8a857a')
const AWNINGS = ['#5f1f22', '#24402f', '#7c6a4a', '#2b3648'].map(rgb)
const SQUARE = { shops: true, light: 7.5 }
const DOORS = ['#5a3522', '#33463d', '#4a2a22', '#3a4350'].map(rgb)
const BAY = 3.05

/** A wall that a neighbour covers has no windows and no eaves. */
function sharedWith(ring, i, others) {
  const { a, b, normal, length } = edge(ring, i)
  const covered = [0.2, 0.5, 0.8].map((t) => {
    const [x, z] = [a[0] + (b[0] - a[0]) * t + normal[0] * 0.7, a[1] + (b[1] - a[1]) * t + normal[1] * 0.7]
    return others.find((o) => inside(o.ring, x, z))
  }).filter(Boolean)
  return covered.length >= 2 || (length < 2 && covered.length) ? covered[0] : null
}

/** True for a wall that looks onto the square. */
function facesSquare(e) {
  const [u, v] = locate((e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2)
  const [u2, v2] = locate((e.a[0] + e.b[0]) / 2 + e.normal[0], (e.a[1] + e.b[1]) / 2 + e.normal[1])
  return u > -52 && u < 145 && Math.abs(v) < 28 && Math.abs(v2) - Math.abs(v) < -0.75 && Math.abs(u2 - u) < 0.6
}

/**
 * `near` adds small parts only. Random choices are made in the same order at both
 * levels, so a building does not change when the player comes closer. Choices
 * for near parts only, such as chimneys, must come last.
 */
export function addBuilding(ctx, building, { buildings, roads, near }) {
  const random = rng(building.id)
  const style = styleOf(building, random)
  const others = buildings.filter((b) => b.id !== building.id)
  const ring = simplify(building.ring)
  if (ring.length < 3) return
  const shared = ring.map((_, i) => sharedWith(ring, i, others))
  const free = ring.map((_, i) => i).filter((i) => !shared[i])

  // The Leaning House tilts towards the town hall. Building it upright and then
  // shearing the new vertices keeps all facade code simple.
  const starts = style.lean ? Object.values(ctx.builders).map((b) => [b, b.position.length]) : []

  const groundTop = style.levels > 1 ? Math.min(4.3, (style.eave / style.levels) * 1.12) : style.eave
  const upper = style.levels > 1 ? (style.eave - groundTop - 0.5) / (style.levels - 1) : 0
  const wallColour = rgb(style.wall)
  const groundColour = rgb(style.ground)
  const trim = rgb(style.trim)
  const frame = rgb(style.frame)

  ring.forEach((_, i) => {
    const wall = wallOf(ring, i)
    const out = [wall.n[0], 0, wall.n[1]]
    const plain = (y0, y1, colour) => ctx.plaster.poly([wall.at(0, y0), wall.at(wall.length, y0), wall.at(wall.length, y1), wall.at(0, y1)], out, colour)
    if (shared[i] || wall.length < 2.2) {
      plain(0, groundTop, groundColour)
      if (style.eave > groundTop) plain(groundTop, style.eave, wallColour)
      return
    }
    // Named houses were matched to photos of the square, so their other sides stay plain.
    const e = edge(ring, i)
    const front = facesSquare(e) ? SQUARE : style.known ? null : streetInFront(e, { roads, buildings: others })
    const shops = front?.shops
    const bays = Math.max(1, Math.round(wall.length / BAY))
    const step = wall.length / bays
    const door = Math.floor(random() * bays)
    const pedimentBays = front && style.pediment && bays >= style.pediment + 2 ? style.pediment : 0

    for (let level = 0; level < style.levels; level++) {
      const y0 = level ? groundTop + (level - 1) * upper : 0
      const y1 = level === style.levels - 1 ? style.eave : level ? y0 + upper : groundTop
      for (let k = 0; k < bays; k++) {
        const s = (k + 0.5) * step
        const cell = { s0: k * step, s1: (k + 1) * step, y0, y1 }
        const o = level ? { s, w: Math.min(1.2, step * 0.5), y: y0 + upper * 0.26, h: Math.min(2.05, upper * 0.53) } : groundOpening(style, s, step, groundTop, shops)
        const isDoor = level === 0 && k === door
        if (isDoor) Object.assign(o, { w: Math.min(1.5, step * 0.6), y: 0.12, h: groundTop * 0.68, arch: style.groundKind === 'arch', solid: random.pick(DOORS) })
        const shop = level === 0 && !isDoor && style.groundKind !== 'window'
        const on = random() < (shop ? 0.88 : front ? 0.5 : 0.4) ? (shop ? 1.15 : random.range(0.35, 1)) : 0.015
        if (near && level === 0) o.archTrim = o.arch ? trim : null
        opening(ctx, wall, cell, o, level ? wallColour : groundColour, on, random)
        const lit = shop && shops && on > 0.5
        const awningColour = lit && random() < 0.4 ? random.pick(AWNINGS) : null
        if (lit) {
          const [x, , z] = wall.at(s, 0, 1.5)
          ctx.field.add(x, 1.5, z, '#ffb060', 1.9, 6)
        }
        if (!near) continue
        if (!isDoor) windowFrame(ctx, wall, o, shop ? rgb('#2c2a28') : frame, shop ? { mullions: o.w > 1.7 ? 2 : 1, transom: 0.76 } : {})
        if (level || style.groundKind === 'window') windowTrim(ctx, wall, o, trim, level === 1 && front ? style.hood : null)
        if (awningColour) awning(ctx, wall, o, awningColour)
      }
    }
    if (front) facadeLights(ctx, wall, groundTop, front.light, style, random)
    if (!near) return

    // Rainwater pipes, corner stones and pilasters.
    ctx.paint.box(wall, 0.2, 0.29, 0.2, style.eave - 0.2, 0.03, 0.12, PIPE)
    if (style.pilasters && front) {
      for (let k = 0; k <= bays; k++) {
        if (style.pilasters === 'ends' && k > 0 && k < bays) continue
        const s = Math.max(0.42, Math.min(wall.length - 0.42, k * step))
        const w = style.pilasters === 'ends' ? 0.42 : 0.24
        ctx.plaster.box(wall, s - w, s + w, groundTop + 0.3, style.eave - 0.55, 0, 0.12, trim)
        ctx.plaster.box(wall, s - w - 0.08, s + w + 0.08, style.eave - 0.55, style.eave - 0.3, 0, 0.18, trim)
        ctx.plaster.box(wall, s - w - 0.06, s + w + 0.06, groundTop + 0.3, groundTop + 0.6, 0, 0.17, trim)
      }
    }
    if (pedimentBays) {
      const width = pedimentBays * step + 0.4
      const s = wall.length / 2
      gable(ctx, wall, s, width, style.eave + 0.42, width * 0.17, 0.5, wallColour, trim)
      ctx.plaster.box(wall, s - 0.4, s + 0.4, style.eave + 0.42 + width * 0.05, style.eave + 0.42 + width * 0.1, 0.2, 0.4, trim)
    }
  })

  if (near) {
    const skip = (i) => Boolean(shared[i])
    moulding(ctx.plaster, ring, [[0.09, 0], [0.09, 0.62], [0, 0.68]], PLINTH, skip)
    if (style.levels > 1) {
      moulding(ctx.plaster, ring, [[0, groundTop - 0.16], [0.16, groundTop - 0.06], [0.16, groundTop + 0.12], [0, groundTop + 0.14]], trim, skip)
      moulding(ctx.snow, ring, [[0.17, groundTop + 0.12], [0.15, groundTop + 0.17], [0, groundTop + 0.2]], SNOW, skip)
    }
    const e = style.eave
    moulding(ctx.plaster, ring, [[0, e - 0.42], [0.1, e - 0.36], [0.12, e - 0.12], [0.34, e], [0.42, e + 0.14], [0.55, e + 0.2], [0.55, e + 0.34]], trim, skip)
    if (style.attic) moulding(ctx.plaster, ring, [[0.1, e + 0.3], [0.1, e + 1.3], [0.2, e + 1.36], [0.2, e + 1.52], [-0.2, e + 1.52]], trim, skip)
  } else {
    moulding(ctx.plaster, ring, [[0, style.eave - 0.3], [0.45, style.eave], [0.45, style.eave + 0.2]], trim, (i) => Boolean(shared[i]))
  }
  addRoof(ctx, ring, free, style, near, random)
  if (style.turret) addTurret(ctx, style)
  for (const [builder, from] of starts) shear(builder, from, style.lean)
}

function groundOpening(style, s, step, top, shops) {
  if (style.groundKind === 'arch') return { s, w: Math.min(1.9, step * 0.62), y: 0.75, h: top * 0.4, arch: true }
  if (style.groundKind === 'shop' && shops) return { s, w: Math.min(2.2, step * 0.72), y: 0.7, h: top * 0.62 }
  return { s, w: Math.min(1.25, step * 0.5), y: 1.1, h: top * 0.46 }
}

function awning(ctx, wall, o, colour) {
  const [l, r, y] = [o.s - o.w / 2 - 0.15, o.s + o.w / 2 + 0.15, o.y + o.h + 0.25]
  const [a, b, c, d] = [wall.at(l, y, 0.03), wall.at(r, y, 0.03), wall.at(r, y - 0.42, 1.05), wall.at(l, y - 0.42, 1.05)]
  ctx.fabric.poly([a, b, c, d], [wall.n[0] * 0.4, 0.92, wall.n[1] * 0.4], colour)
  ctx.fabric.poly([d, c, wall.at(r, y - 0.66, 1.05), wall.at(l, y - 0.66, 1.05)], [wall.n[0], 0, wall.n[1]], colour)
  const lift = (p) => [p[0], p[1] + 0.05, p[2]]
  ctx.snow.poly([a, b, c, d].map(lift), [wall.n[0] * 0.4, 0.92, wall.n[1] * 0.4], SNOW)
}

function facadeLights(ctx, wall, groundTop, power, style, random) {
  const count = Math.max(1, Math.round(wall.length / 6))
  for (let k = 0; k < count; k++) {
    const [x, , z] = wall.at(((k + 0.5) / count) * wall.length, 0, 1.1)
    ctx.field.add(x, groundTop + 0.8, z, style.spot ?? random.pick(['#ffc98a', '#ffd9a8', '#ffc079']), power, 13)
  }
}

function addRoof(ctx, ring, free, style, near, random) {
  const eaves = free.length ? offset(ring, 0.5) : ring
  const base = style.eave + 0.3
  const slope = 0.72
  const cap = Math.min(5.4, 2.2 + style.eave * 0.26)
  const colour = rgb(style.roof)
  for (const face of roofFaces(eaves, free, slope, cap, near ? FINE_GRID : COARSE_GRID)) {
    const points = face.points.map(([x, y, z]) => [x, y + base, z])
    ctx.roof.poly(points, faceNormal(points), colour)
  }
  // Gable walls fill the gap between the eaves line and the roof at shared walls.
  ring.forEach((_, i) => {
    if (free.includes(i)) return
    const wall = wallOf(ring, i)
    const steps = Math.max(2, Math.ceil(wall.length / 1.2))
    const top = (s) => {
      const [x, , z] = wall.at(s, 0, 0)
      return base + roofHeight(eaves, free, slope, cap, x, z) + 0.25
    }
    for (let k = 0; k < steps; k++) {
      const [a, b] = [(k / steps) * wall.length, ((k + 1) / steps) * wall.length]
      ctx.plaster.poly([wall.at(a, style.eave - 0.1, 0.02), wall.at(b, style.eave - 0.1, 0.02), wall.at(b, top(b), 0.02), wall.at(a, top(a), 0.02)], [wall.n[0], 0, wall.n[1]], rgb(style.wall))
    }
  })
  if (!near) return
  const xs = ring.map((p) => p[0])
  const zs = ring.map((p) => p[1])
  for (let n = 0, tries = 0; n < 3 && tries < 30; tries++) {
    const [x, z] = [random.range(Math.min(...xs), Math.max(...xs)), random.range(Math.min(...zs), Math.max(...zs))]
    const h = roofHeight(eaves, free, slope, cap, x, z)
    if (!inside(ring, x, z) || h < cap * 0.6) continue
    n++
    const m = new THREE.Matrix4().makeRotationY(heading(1, 0)).setPosition(x, base + h + 0.4, z)
    ctx.plaster.add(new THREE.BoxGeometry(0.95, 2.4, 0.65), m, rgb('#a35d45'))
    ctx.snow.add(new THREE.BoxGeometry(1.1, 0.16, 0.8), m.clone().setPosition(x, base + h + 1.65, z), SNOW)
  }
}

/** Rooftop lantern on the corner towards the river. */
function addTurret(ctx, { turret: [x, z], eave, trim }) {
  const m = new THREE.Matrix4().makeTranslation(x, eave + 2.4, z)
  ctx.plaster.add(new THREE.CylinderGeometry(2.3, 2.5, 4.4, 12), m, rgb(trim))
  ctx.plaster.add(new THREE.CylinderGeometry(2.75, 2.45, 0.4, 24), m.clone().setPosition(x, eave + 4.7, z), rgb(trim))
  ctx.snow.add(new THREE.ConeGeometry(2.7, 0.9, 24), m.clone().setPosition(x, eave + 5.3, z), SNOW)
  for (let k = 0; k < 12; k++) {
    const a = ((k + 0.5) / 12) * Math.PI * 2
    const [n0, n1] = [Math.sin(a), Math.cos(a)]
    const at = (s, y) => [x + n0 * 2.36 + n1 * s, eave + y, z + n1 * 2.36 - n0 * s]
    ctx.window.poly([at(-0.4, 1.4), at(0.4, 1.4), at(0.4, 3.8), at(-0.4, 3.8)], [n0, 0, n1], [1, 1, 1], [[0, 0], [1, 0], [1, 1], [0, 1]], [0.8, 2.4, k / 12, 1.4])
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2
    ctx.plaster.add(new THREE.ConeGeometry(0.16, 1.7, 8), m.clone().setPosition(x + Math.sin(a) * 2.4, eave + 5.8, z + Math.cos(a) * 2.4), rgb(trim))
  }
  ctx.field.add(x + 3.2, eave + 2, z - 1.5, '#e4ecff', 9, 10)
}

export function faceNormal([a, ...rest]) {
  for (let i = 1; i < rest.length; i++) {
    const [b, c] = [rest[i - 1], rest[i]]
    const n = [
      (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]),
      (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]),
      (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]),
    ]
    const length = Math.hypot(...n)
    if (length < 1e-6) continue
    const k = (n[1] < 0 ? -1 : 1) / length
    return n.map((v) => v * k)
  }
  return [0, 1, 0]
}

function shear(builder, from, amount) {
  const { position } = builder
  for (let i = from; i < position.length; i += 3) position[i] -= position[i + 1] * amount
}
