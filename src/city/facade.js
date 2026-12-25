import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge, offset } from '../geo/polygon.js'
import { riseOf } from './facade/arch.js'

const SNOW = rgb('#c9d2e0')
export const REVEAL = 0.2
/** Distance between a wall and the glass in front of it, for `ctx.flush`, in metres. Less than that flickers from afar. */
const FLUSH = 0.05
/** Straight pieces in a round arch. */
export const ARC = 8

/** A plain rectangle of wall, [s0, s1, y0, y1], in the colours of its zones. */
export function wallFace(ctx, wall, [s0, s1, y0, y1], zones, colour, wet) {
  const out = [wall.n[0], 0, wall.n[1]]
  let from = y0
  for (const zone of zones ?? [{ to: y1, colour }]) {
    const to = Math.min(y1, zone.to)
    if (to - from < 0.01) continue
    if (zone.surface !== undefined) ctx.plaster.surface = zone.surface
    ctx.plaster.poly([wall.at(s0, from), wall.at(s1, from), wall.at(s1, to), wall.at(s0, to)], out, zone.colour, undefined, wet)
    from = to
  }
}

/**
 * Cuts one window or door opening into a rectangular piece of wall. Some fields of `o` are for described houses:
 * `depth` of the reveal, `blind` for a niche without glass, `back` for the colour behind a passage, and
 * `through` for a passage with its own walls behind the opening, and
 * `zones` as [{ to, colour, surface }] from below, where the wall changes its colour.
 * With `ctx.flush` the wall has a hole only for a passage, and the glass or the door lies in front of it.
 */
export function opening(ctx, wall, cell, o, colour, lightLevel, random) {
  const { r, n } = wall
  const out = [n[0], 0, n[1]]
  const [left, right, top] = [o.s - o.w / 2, o.s + o.w / 2, o.y + o.h]
  const at = wall.at
  // `wet` is how much water runs down at the top edge of a part of the wall.
  const wet = o.wet ?? 0
  const flush = ctx.flush && !o.through && !o.room
  const deep = flush ? -FLUSH : o.depth ?? REVEAL
  const face = (s0, s1, y0, y1, share) => {
    if (s1 - s0 > 0.01 && y1 - y0 > 0.01) wallFace(ctx, wall, [s0, s1, y0, y1], o.zones, colour, [0, 0, wet * share, wet * share])
  }
  if (flush) face(cell.s0, cell.s1, cell.y0, cell.y1, 0.45)
  else {
    face(cell.s0, left, cell.y0, cell.y1, 0.45)
    face(right, cell.s1, cell.y0, cell.y1, 0.45)
    face(left, right, cell.y0, o.y, 1)
  }

  const rise = riseOf(o)
  const height = o.h + rise
  const glass = (points, y0 = o.y, h = height) => ctx.window.poly(points.map(([s, y]) => at(s, y, -deep)), out, [1, 1, 1],
    points.map(([s, y]) => [1 - (s - left) / o.w, (y - y0) / h]), [o.w, h, random(), lightLevel])
  // Little light reaches the sides of a deep passage.
  const jamb = colour.map((c) => c * (o.back ? 0.3 : 0.9))
  const inward = (a, b, normal) => ctx.plaster.poly([at(...a, 0), at(...b, 0), at(...b, -deep), at(...a, -deep)], normal, jamb)

  const behind = (points) => !o.through && ctx.plaster.poly(points.map(([s, y]) => at(s, y, -deep)), out, o.back ?? colour)

  if (o.solid) {
    // A door may have glass at its top.
    const leaf = top - (o.light ?? 0)
    ctx.wood.poly([at(left, o.y, -deep), at(right, o.y, -deep), at(right, leaf, -deep), at(left, leaf, -deep)], out, o.solid)
    if (o.light) glass([[left, leaf], [right, leaf], [right, top], [left, top]], leaf, o.light)
  } else if (o.blind || o.back || o.through) behind([[left, o.y], [right, o.y], [right, top], [left, top]])
  else glass([[left, o.y], [right, o.y], [right, top], [left, top]])
  if (flush) {
    if (!o.arch) return
    const fan = Array.from({ length: ARC + 1 }, (_, k) => archPoint(o, rise, k))
    if (o.blind || o.back) behind(fan)
    else glass(fan)
    return
  }
  if (!o.through) {
    inward([left, o.y], [left, top], [r[0], 0, r[1]])
    inward([right, o.y], [right, top], [-r[0], 0, -r[1]])
    inward([left, o.y], [right, o.y], [0, 1, 0])
  }
  if (!o.arch) {
    face(left, right, top, cell.y1, 0.6)
    if (!o.through) inward([left, top], [right, top], [0, -1, 0])
    return
  }
  const arc = (k) => archPoint(o, rise, k)
  const fan = [[left, top]]
  // Above the arch the wall can change its colour.
  const crown = o.zones ? Math.min(cell.y1, top + rise + 0.02) : cell.y1
  face(left, right, crown, cell.y1, 0.6)
  for (let k = 0; k < ARC; k++) {
    const [p, q] = [arc(k), arc(k + 1)]
    ctx.plaster.poly([at(...p), at(...q), at(q[0], crown), at(p[0], crown)], out, colour)
    const m = Math.PI * (1 - (k + 0.5) / ARC)
    inward(p, q, [-Math.cos(m) * r[0], -Math.sin(m), -Math.cos(m) * r[1]])
    fan.push(q)
  }
  if (o.blind || o.back || o.through) behind(fan)
  else glass(fan)
  if (o.archTrim) {
    const band = o.archBand ?? 0.2
    const outer = (k) => {
      const a = Math.PI * (1 - k / ARC)
      return [o.s + Math.cos(a) * (o.w / 2 + band), top + Math.sin(a) * (rise + band)]
    }
    for (let k = 0; k < ARC; k++) {
      ctx.plaster.poly([at(...arc(k), 0.06), at(...arc(k + 1), 0.06), at(...outer(k + 1), 0.06), at(...outer(k), 0.06)], out, o.archTrim)
      const m = Math.PI * (1 - (k + 0.5) / ARC)
      ctx.plaster.poly([at(...outer(k), 0.06), at(...outer(k + 1), 0.06), at(...outer(k + 1), 0), at(...outer(k), 0)],
        [Math.cos(m) * r[0], Math.sin(m), Math.cos(m) * r[1]], o.archTrim)
    }
  }
}

/** Point `k` of the round top of an opening, from left to right. */
function archPoint(o, rise, k) {
  const a = Math.PI * (1 - k / ARC)
  return [o.s + Math.cos(a) * o.w / 2, o.y + o.h + Math.sin(a) * rise]
}

/** Wooden frame with one mullion and one transom, set back in the opening. */
export function windowFrame(ctx, wall, o, colour, { mullions = 1, transom = 0.68 } = {}) {
  const [l, r, b, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h]
  const [d0, d1, k] = [-REVEAL, -REVEAL + 0.06, 0.075]
  const bar = (s0, s1, y0, y1) => ctx.paint.box(wall, s0, s1, y0, y1, d0, d1, colour)
  bar(l, l + k, b, t)
  bar(r - k, r, b, t)
  bar(l, r, b, b + k)
  bar(l, r, t - k, t)
  for (let m = 1; m <= mullions; m++) {
    const s = l + (o.w * m) / (mullions + 1)
    bar(s - k * 0.4, s + k * 0.4, b, t)
  }
  if (transom) bar(l, r, b + o.h * transom, b + o.h * transom + k * 0.8)
}

/** Plaster surround, sill with snow on it, and an optional hood above. */
export function windowTrim(ctx, wall, o, colour, hood) {
  const [l, r, b, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y, o.y + o.h]
  const box = (...a) => ctx.plaster.box(wall, ...a, colour)
  box(l - 0.16, l, b, t, 0, 0.05)
  box(r, r + 0.16, b, t, 0, 0.05)
  box(l - 0.16, r + 0.16, t, t + 0.18, 0, 0.06)
  box(l - 0.22, r + 0.22, b - 0.13, b, 0, 0.17)
  ctx.snow.box(wall, l - 0.18, r + 0.18, b, b + 0.045, 0, 0.15, SNOW)
  if (hood) windowHood(ctx, wall, o, colour, hood)
}

/** A ledge or a small gable above a window. */
export function windowHood(ctx, wall, o, colour, kind) {
  const [l, r, t] = [o.s - o.w / 2, o.s + o.w / 2, o.y + o.h]
  ctx.plaster.box(wall, l - 0.28, r + 0.28, t + 0.34, t + 0.44, 0, 0.24, colour)
  if (kind === 'flat') {
    ctx.snow.box(wall, l - 0.26, r + 0.26, t + 0.44, t + 0.5, 0, 0.22, SNOW)
    return
  }
  gable(ctx, wall, o.s, o.w + 0.56, t + 0.44, 0.42, 0.22, colour, colour)
}

/** Triangular pediment that stands out from the wall by `depth`. */
export function gable(ctx, wall, s, width, y, rise, depth, face, rim) {
  const { r, n } = wall
  const at = wall.at
  const [l, e] = [s - width / 2, s + width / 2]
  ctx.plaster.poly([at(l, y, depth * 0.6), at(e, y, depth * 0.6), at(s, y + rise, depth * 0.6)], [n[0], 0, n[1]], face)
  const thick = Math.min(0.42, rise * 0.24)
  const hyp = Math.hypot(width / 2, rise)
  const [ns, ny] = [rise / hyp, width / 2 / hyp]
  for (const [from, sign] of [[l, -1], [e, 1]]) {
    const normal = [r[0] * ns * sign, ny, r[1] * ns * sign]
    const k = thick / ny
    ctx.plaster.poly([at(from, y, depth), at(s, y + rise, depth), at(s, y + rise + k, depth), at(from, y + k, depth)], [n[0], 0, n[1]], rim)
    ctx.snow.poly([at(from + sign * 0.1, y + k, -0.5), at(from + sign * 0.1, y + k, depth + 0.05), at(s, y + rise + k + 0.05, depth + 0.05), at(s, y + rise + k + 0.05, -0.5)], normal, SNOW)
    ctx.plaster.poly([at(from, y, 0), at(from, y, depth), at(s, y + rise, depth), at(s, y + rise, 0)], [-normal[0], -ny, -normal[2]], rim)
  }
}

/** Sweeps a moulding around the building. `profile` is a list of [outwards, y]. */
export function moulding(builder, ring, profile, colour, skip = () => false) {
  const rings = profile.map(([d]) => offset(ring, d))
  for (let i = 0; i < ring.length; i++) {
    if (skip(i)) continue
    const j = (i + 1) % ring.length
    const { normal } = edge(ring, i)
    for (let k = 1; k < profile.length; k++) {
      const [d0, y0] = profile[k - 1]
      const [d1, y1] = profile[k]
      const length = Math.hypot(d1 - d0, y1 - y0)
      const [up, side] = [-(d1 - d0) / length, (y1 - y0) / length]
      const p = (which, at, y) => [rings[which][at][0], y, rings[which][at][1]]
      builder.poly([p(k - 1, i, y0), p(k - 1, j, y0), p(k, j, y1), p(k, i, y1)], [normal[0] * side, up, normal[1] * side], colour)
    }
  }
}

export const wallOf = (ring, i) => {
  const e = edge(ring, i)
  return { ...wallFrame(e.a, e.dir, e.normal), length: e.length }
}
