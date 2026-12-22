import * as THREE from 'three'
import { SNOW, faceNormal } from '../city/building.js'
import { moulding, opening } from '../city/facade.js'
import { wallFrame } from '../geo/MeshBuilder.js'
import { edge, offset } from '../geo/polygon.js'
import { roofFaces } from '../geo/roof.js'

// Parts that several old-town landmarks share. Heights are relative to `base`,
// the ground level at the main entrance.

/** Wall frames of a ring. Each has `at(s, y, d)`: along the wall, up from `base`, outwards. */
export const wallsOf = (ring, base) => ring.map((_, i) => {
  const e = edge(ring, i)
  return { ...wallFrame(e.a, e.dir, e.normal, base), length: e.length }
})

/** Ring of a box in the frame of a wall, between distances d0 < d1 from it. */
export const boxRing = (wall, s0, s1, d0, d1) => [[s0, d1], [s1, d1], [s1, d0], [s0, d0]].map(([s, d]) => {
  const [x, , z] = wall.at(s, 0, d)
  return [x, z]
})

export const plain = (builder, wall, s0, s1, y0, y1, colour, d = 0) => builder.poly(
  [wall.at(s0, y0, d), wall.at(s1, y0, d), wall.at(s1, y1, d), wall.at(s0, y1, d)], [wall.n[0], 0, wall.n[1]], colour)

/**
 * One wall cell with a rectangular window or door. From far away the glass lies
 * on the wall, because the reveals would cost most of the triangles.
 */
export function cell(ctx, near, wall, area, o, colour, light, random) {
  if (near) return opening(ctx, wall, area, o, colour, light, random)
  plain(ctx.plaster, wall, area.s0, area.s1, area.y0, area.y1, colour)
  const [l, r, b, t, d] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h, 0.06]
  const [points, out] = [[wall.at(l, b, d), wall.at(r, b, d), wall.at(r, t, d), wall.at(l, t, d)], [wall.n[0], 0, wall.n[1]]]
  if (o.solid) ctx.wood.poly(points, out, o.solid)
  else ctx.window.poly(points, out, [1, 1, 1], [[1, 0], [0, 0], [0, 1], [1, 1]], [o.w, o.h, random(), light])
}

/**
 * Brick wall. The plaster texture has no courses, so up close every second
 * mortar joint is a pale strip. From far away the strips would flicker.
 */
export function brickwork(ctx, near, wall, s0, s1, y0, y1, colour, d = 0) {
  plain(ctx.plaster, wall, s0, s1, y0, y1, colour, d)
  if (!near) return
  const joint = colour.map((v) => Math.min(1, v * 1.35 + 0.05))
  for (let y = Math.ceil(y0 / 0.2) * 0.2 + 0.03; y < y1 - 0.04; y += 0.2) plain(ctx.plaster, wall, s0, s1, y, y + 0.03, joint, d + 0.012)
}

export const lowest = (site) => Math.min(...site.ring.map(([x, z]) => site.ground(x, z))) - 0.3

/** Moulding with heights relative to `base`. */
export const band = (builder, ring, base, profile, colour, skip) => moulding(builder, ring, profile.map(([d, y]) => [d, y + base]), colour, skip)

const distinct = (points) => points.filter((p, i) => {
  const q = points[(i + points.length - 1) % points.length]
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 1e-3
})

/** Hipped roof with overhanging eaves. */
export function hipRoof(ctx, ring, y, slope, colour, { over = 0.6, cap = 99, builder = ctx.roof } = {}) {
  const eaves = offset(ring, over)
  for (const face of roofFaces(eaves, ring.map((_, i) => i), slope, cap)) {
    // Clipping can repeat a corner. MeshBuilder takes the winding from the first three points.
    const points = distinct(face.points.map(([x, h, z]) => [x, y + h, z]))
    if (points.length > 2) builder.poly(points, faceNormal(points), colour)
  }
}

/** Saddle roof whose ridge runs away from the wall, from distance d0 to d1. */
export function saddleRoof(builder, wall, s, width, y, rise, d0, d1, colour) {
  for (const side of [-1, 1]) {
    const points = [wall.at(s + side * width / 2, y, d1), wall.at(s, y + rise, d1), wall.at(s, y + rise, d0), wall.at(s + side * width / 2, y, d0)]
    builder.poly(points, faceNormal(points), colour)
  }
}

/** Ground frame of a building: s along its axis, d to the left of the axis. */
export const axisFrame = (origin, [ax, az], base) => {
  const length = Math.hypot(ax, az)
  const r = [ax / length, az / length]
  return wallFrame(origin, r, [r[1], -r[0]], base)
}

/** The same frame turned, so that `d` runs along the axis and `s` to the right of it. */
export const across = (frame) => ({ r: [-frame.n[0], -frame.n[1]], n: frame.r, at: (s, y, d = 0) => frame.at(d, y, -s) })

/** The same frame seen from the other side: walls that look to the right of the axis. */
export const mirrored = (frame) => ({ r: [-frame.r[0], -frame.r[1]], n: [-frame.n[0], -frame.n[1]], at: (s, y, d = 0) => frame.at(-s, y, -d) })

/** Room with a single-pitch roof that falls outwards from `high` to `low`, both [d, y]. */
export function leanTo(ctx, near, wall, s0, s1, high, low, bottom, colour, roof, over = 0.35) {
  brickwork(ctx, near, wall, s0, s1, bottom, low[1], colour, low[0])
  for (const [s, sign] of [[s0, -1], [s1, 1]]) {
    ctx.plaster.poly([wall.at(s, bottom, high[0]), wall.at(s, bottom, low[0]), wall.at(s, low[1], low[0]), wall.at(s, high[1], high[0])], [wall.r[0] * sign, 0, wall.r[1] * sign], colour)
  }
  const fall = (high[1] - low[1]) / (low[0] - high[0])
  const [d, y] = [low[0] + over, low[1] - fall * over + 0.12]
  const points = [wall.at(s0 - 0.2, high[1] + 0.12, high[0]), wall.at(s1 + 0.2, high[1] + 0.12, high[0]), wall.at(s1 + 0.2, y, d), wall.at(s0 - 0.2, y, d)]
  ctx.roof.poly(points, faceNormal(points), roof)
  const edge = [wall.at(s0 - 0.2, y - 0.2, d), wall.at(s1 + 0.2, y - 0.2, d), wall.at(s1 + 0.2, y, d), wall.at(s0 - 0.2, y, d)]
  ctx.paint.poly(edge, [wall.n[0], 0, wall.n[1]], roof)
}

/** Flat faces between horizontal rings of equal length: towers, spires, domes and caps. */
export function loft(builder, rings, colour) {
  const middle = (ring) => [0, 1, 2].map((k) => ring.reduce((sum, p) => sum + p[k], 0) / ring.length)
  for (let k = 1; k < rings.length; k++) {
    const [low, high] = [rings[k - 1], rings[k]]
    const [c0, c1] = [middle(low), middle(high)]
    for (let i = 0; i < low.length; i++) {
      const j = (i + 1) % low.length
      const points = distinct([low[i], low[j], high[j], high[i]])
      if (points.length < 3) continue
      let n = faceNormal(points)
      const out = points.reduce((sum, p) => sum + (p[0] - (c0[0] + c1[0]) / 2) * n[0] + (p[1] - (c0[1] + c1[1]) / 2) * n[1] + (p[2] - (c0[2] + c1[2]) / 2) * n[2], 0)
      if (out < 0) n = n.map((v) => -v)
      builder.poly(points, n, colour)
    }
  }
}

/** Spire that starts square under the eaves and turns into an octagon at `broach`. */
export function broachSpire(builder, frame, s, d, half, y, broach, top, colour) {
  const ring = (radius, h) => Array.from({ length: 8 }, (_, k) => {
    const a = ((k + 0.5) / 8) * Math.PI * 2
    return frame.at(s + Math.cos(a) * radius, h, d + Math.sin(a) * radius)
  })
  // Two octagon corners share each corner of the square.
  const square = Array.from({ length: 8 }, (_, k) => {
    const a = ((k + 0.5) / 8) * Math.PI * 2
    return frame.at(s + Math.sign(Math.cos(a)) * half, y, d + Math.sign(Math.sin(a)) * half)
  })
  loft(builder, [square, ring(broach.radius, broach.y), ring(0.05, top)], colour)
}

/** Regular polygon as [x, y, z] points. `turn` is the direction of the first side's normal. */
export const polygonAt = (cx, y, cz, radius, sides, turn) => Array.from({ length: sides }, (_, k) => {
  const a = turn - ((k + 0.5) / sides) * Math.PI * 2
  return [cx + Math.sin(a) * radius, y, cz + Math.cos(a) * radius]
})

/** Outline of an opening from its sill, with `s, w, y, h` as in facade.js. `h` ends where the arch starts. `low` below 1 presses a pointed arch down. */
export function outline({ s, w, y, h, kind = 'flat', low = 1 }, grow = 0, steps = 5) {
  const [l, r, top] = [s - w / 2 - grow, s + w / 2 + grow, y + h]
  const points = [[l, y], [r, y], [r, top]]
  if (kind === 'flat') return [[l, y], [r, y], [r, top + grow], [l, top + grow]]
  if (kind === 'round') for (let k = 1; k < 2 * steps; k++) points.push([s + (w / 2 + grow) * Math.cos((k / (2 * steps)) * Math.PI), top + (w / 2 + grow) * Math.sin((k / (2 * steps)) * Math.PI)])
  else {
    // Each side of a pointed arch is an arc around the opposite springing point.
    const arc = (k) => [Math.cos((k / steps) * Math.PI / 3) * (w + grow), Math.sin((k / steps) * Math.PI / 3) * (w + grow) * low]
    const cut = (x) => Math.max(0, x - w / 2)
    for (let k = 1; k <= steps; k++) points.push([s + cut(arc(k)[0]), top + arc(k)[1]])
    for (let k = steps - 1; k >= 1; k--) points.push([s - cut(arc(k)[0]), top + arc(k)[1]])
  }
  points.push([l, top])
  return points
}

const total = (o) => o.h + (o.kind === 'round' ? o.w / 2 : o.kind === 'pointed' ? o.w * 0.866 * (o.low ?? 1) : 0)

/**
 * A window, door or niche set on a wall. The surround stands out by `depth`,
 * so it reads as recessed and the wall behind needs no hole.
 * Pass `light` for glass or `fill` for a closed niche. `lift` separates one inset from another below it.
 */
export function inset(ctx, wall, o, { light, fill, builder = ctx.plaster, rim, width = 0.22, depth = 0.16, lift = 0.03, seed = 0, near = true }) {
  const out = [wall.n[0], 0, wall.n[1]]
  const inner = outline(o)
  const place = (points, d) => points.map(([s, y]) => wall.at(s, y, d))
  if (fill) builder.poly(place(inner, lift), out, fill)
  else ctx.window.poly(place(inner, lift), out, [1, 1, 1], inner.map(([s, y]) => [0.5 - (s - o.s) / o.w, (y - o.y) / total(o)]), [o.w, total(o), seed, light])
  if (!rim || !near) return
  const outer = outline(o, width)
  for (let i = 1; i < inner.length; i++) {
    const j = (i + 1) % inner.length
    const [a, b, c, d] = [inner[i], inner[j], outer[j], outer[i]]
    ctx.plaster.poly([wall.at(...a, depth), wall.at(...b, depth), wall.at(...c, depth), wall.at(...d, depth)], out, rim)
    for (const [p, q, sign, colour] of [[a, b, 1, rim.map((v) => v * 0.6)], [d, c, -1, rim]]) {
      const length = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1
      const [ns, ny] = [-(q[1] - p[1]) / length * sign, (q[0] - p[0]) / length * sign]
      ctx.plaster.poly([wall.at(...p, depth), wall.at(...q, depth), wall.at(...q, 0), wall.at(...p, 0)], [wall.r[0] * ns, ny, wall.r[1] * ns], colour)
    }
  }
}

/** Glazing bars of an inset window. */
export function bars(ctx, wall, o, colour, columns, rows, size = 0.05) {
  const [l, top] = [o.s - o.w / 2, o.y + o.h]
  const rise = (s) => {
    const x = Math.abs(s - o.s)
    if (o.kind === 'round') return Math.sqrt(Math.max(0, (o.w / 2) ** 2 - x * x))
    if (o.kind === 'pointed') return Math.sqrt(Math.max(0, o.w ** 2 - (x + o.w / 2) ** 2)) * (o.low ?? 1)
    return 0
  }
  for (let k = 1; k < columns; k++) {
    const s = l + (o.w * k) / columns
    plain(ctx.paint, wall, s - size / 2, s + size / 2, o.y, top + rise(s), colour, 0.06)
  }
  for (let k = 1; k <= rows; k++) {
    const y = o.y + (o.h * k) / rows
    plain(ctx.paint, wall, l, l + o.w, y - size / 2, y + size / 2, colour, 0.06)
  }
}

/** Stepped buttress. `steps` is a list of [top, depth], from the ground up. */
export function buttress(ctx, wall, s, width, bottom, steps, colour, cap) {
  let y = bottom
  steps.forEach(([top, depth], i) => {
    const next = steps[i + 1]?.[1] ?? 0
    const [l, r] = [s - width / 2, s + width / 2]
    ctx.plaster.box(wall, l, r, y, top, 0, depth, colour)
    const slope = [wall.at(l - 0.04, top, depth + 0.06), wall.at(r + 0.04, top, depth + 0.06), wall.at(r + 0.04, top + (depth - next) * 1.1, next), wall.at(l - 0.04, top + (depth - next) * 1.1, next)]
    ctx.paint.poly(slope, faceNormal(slope), cap)
    for (const [e, sign] of [[l, -1], [r, 1]]) {
      ctx.plaster.poly([wall.at(e, top, depth), wall.at(e, top + (depth - next) * 1.1, next), wall.at(e, top, next)], [wall.r[0] * sign, 0, wall.r[1] * sign], colour)
    }
    y = top
  })
}

const GOLD = new THREE.Color('#d9a441').toArray()

/** Gilded ball, and a cross above it if `cross` is its height. */
export function finial(ctx, x, y, z, radius, cross, turn = 0) {
  const at = (dy) => new THREE.Matrix4().makeRotationY(turn).setPosition(x, y + dy, z)
  ctx.metal.add(new THREE.SphereGeometry(radius, 10, 8), at(radius), GOLD)
  if (!cross) return
  const t = Math.max(0.05, cross * 0.05)
  ctx.metal.add(new THREE.BoxGeometry(t, cross, t), at(radius * 2 + cross / 2), GOLD)
  ctx.metal.add(new THREE.BoxGeometry(cross * 0.55, t, t), at(radius * 2 + cross * 0.66), GOLD)
}

export { SNOW }
