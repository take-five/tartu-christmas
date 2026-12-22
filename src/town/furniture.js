import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'

const STEEL = rgb('#4d5257')
const RAIL = rgb('#6a645e')
const TIE = rgb('#4b443d')
const SNOW = rgb('#c9d2e0')
const TRODDEN = rgb('#a9b0bc')
const CONCRETE = rgb('#aaa79f')
const TAR = rgb('#3b3e44')
const IRON = rgb('#2b3034')
const BLUE = rgb('#1f4f8f')
const FOOTWAYS = new Set(['footway', 'pedestrian', 'path', 'cycleway', 'track'])
const HIGHEST = 1e3

/** Two rails with ties, for a piece of line of at most 16 m. */
export function addRails(ctx, [a, b], { walk }, near) {
  const e = edge([a, b], 0)
  if (!e.length) return
  const frame = wallFrame(a, e.dir, e.normal)
  const [ya, yb] = [walk(...a, HIGHEST) + 0.05, walk(...b, HIGHEST) + 0.05]
  const y = (s) => ya + ((yb - ya) * s) / e.length
  const [low, high] = [near ? 0.02 : 0.06, near ? 0.16 : 0.12]
  for (const d of [-0.76, 0.76]) {
    const w = near ? 0.035 : 0.06
    ctx.metal.poly([frame.at(0, ya + high, d - w), frame.at(e.length, yb + high, d - w), frame.at(e.length, yb + high, d + w), frame.at(0, ya + high, d + w)], [0, 1, 0], RAIL)
    if (near) for (const k of [-1, 1]) ctx.metal.poly([frame.at(0, ya + low, d + w * k), frame.at(e.length, yb + low, d + w * k), frame.at(e.length, yb + high, d + w * k), frame.at(0, ya + high, d + w * k)], [frame.n[0] * k, 0, frame.n[1] * k], RAIL)
  }
  if (!near) return
  for (let s = 0.4; s < e.length; s += 0.8) ctx.snow.poly([frame.at(s - 0.12, y(s) + 0.06, -1.25), frame.at(s + 0.12, y(s) + 0.06, -1.25), frame.at(s + 0.12, y(s) + 0.06, 1.25), frame.at(s - 0.12, y(s) + 0.06, 1.25)], [0, 1, 0], TIE)
}

/** One straight part of a bridge: slab, railings on the outer edges, and a pier where the ground is far below. */
export function addDeckPart(ctx, { deck: { id, kind, line, heights, left, right, rails }, i }, terrain, near) {
  const e = edge([line[i], line[i + 1]], 0)
  if (!e.length) return
  const frame = wallFrame(line[i], e.dir, e.normal)
  const [y0, y1] = [heights[i], heights[i + 1]]
  // The normal of a frame points to the right side.
  const [d0, d1] = [-left, right]
  const thick = left + right > 5 ? 0.9 : 0.35
  const top = (builder, from, to, lift, colour) => builder.poly([frame.at(-0.1, y0 + lift, from), frame.at(e.length + 0.1, y1 + lift, from), frame.at(e.length + 0.1, y1 + lift, to), frame.at(-0.1, y0 + lift, to)], [0, 1, 0], colour)
  if (kind === 'railway') top(ctx.snow, d0, d1, 0, TRODDEN)
  else if (FOOTWAYS.has(kind)) top(ctx.snow, d0, d1, 0.02, TRODDEN)
  else {
    top(ctx.paint, d0 + 0.5, d1 - 0.5, 0, TAR)
    top(ctx.snow, d0, d0 + 0.5, 0.06, TRODDEN)
    top(ctx.snow, d1 - 0.5, d1, 0.06, TRODDEN)
  }
  ctx.plaster.poly([frame.at(0, y0 - thick, d0), frame.at(e.length, y1 - thick, d0), frame.at(e.length, y1 - thick, d1), frame.at(0, y0 - thick, d1)], [0, -1, 0], CONCRETE)
  for (const [d, sign, open] of [[d0, -1, rails[0]], [d1, 1, rails[1]]]) {
    ctx.plaster.poly([frame.at(0, y0 - thick, d), frame.at(e.length, y1 - thick, d), frame.at(e.length, y1 + 0.1, d), frame.at(0, y0 + 0.1, d)], [frame.n[0] * sign, 0, frame.n[1] * sign], CONCRETE)
    if (!open) continue
    railing(ctx, frame, e.length, y0, y1, d - 0.08 * sign, near)
    const [a, b] = [frame.at(0, 0, d - 0.08 * sign), frame.at(e.length, 0, d - 0.08 * sign)]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.1, y0: Math.min(y0, y1) - 1 })
  }
  const [x, , z] = frame.at(e.length / 2, 0)
  const soil = terrain.bed(x, z)
  if (i % 4 !== 2 || (y0 + y1) / 2 - thick - soil < 2.2) return
  const pier = [e.length / 2 - 0.45, e.length / 2 + 0.45, soil - 1, (y0 + y1) / 2 - thick, d0 + 0.5, Math.max(d0 + 1.2, d1 - 0.5)]
  ctx.plaster.box(frame, ...pier, CONCRETE, { back: true })
  const [p, q] = [frame.at(e.length / 2, 0, pier[4]), frame.at(e.length / 2, 0, pier[5])]
  ctx.colliders.push({ from: [p[0], p[2]], to: [q[0], q[2]], r: 0.45, y1: Math.min(y0, y1) - 1 })
}

function railing(ctx, frame, length, y0, y1, d, near) {
  const face = (low, high, side) => ctx.metal.poly([frame.at(0, y0 + low, d), frame.at(length, y1 + low, d), frame.at(length, y1 + high, d), frame.at(0, y0 + high, d)], [frame.n[0] * side, 0, frame.n[1] * side], IRON)
  for (const side of [-1, 1]) for (const [low, high] of near ? [[1, 1.07], [0.55, 0.59], [0.2, 0.24]] : [[0.95, 1.07]]) face(low, high, side)
  if (near) for (let s = 0; s < length; s += 2) ctx.metal.box(frame, s - 0.03, s + 0.03, y0 + ((y1 - y0) * s) / length, y0 + ((y1 - y0) * s) / length + 1, d - 0.03, d + 0.03, IRON, { back: true })
}

/** A sign, and a glass shelter where the map has one. `turn` is the direction to the street. */
export function addStop(ctx, { x, z, shelter, turn }, ground, near) {
  const facing = [-Math.sin(turn), -Math.cos(turn)]
  const frame = wallFrame([x, z], [-facing[1], facing[0]], facing, ground(x, z))
  ctx.metal.box(frame, 1.95, 2.02, 0, 2.7, -0.03, 0.04, STEEL, { back: true })
  ctx.paint.box(frame, 1.7, 2.27, 2.1, 2.7, 0.04, 0.07, BLUE, { back: true })
  ctx.colliders.push({ ...spot(frame, 1.98, 0), r: 0.1 })
  if (!shelter) return
  const [w, back, front] = [1.7, -2.4, -1]
  ctx.metal.box(frame, -w - 0.1, w + 0.1, 2.35, 2.45, back - 0.1, front + 0.2, STEEL, { back: true, topColour: SNOW })
  if (near) for (const s of [-w, w]) for (const d of [back, front]) ctx.metal.box(frame, s - 0.04, s + 0.04, 0, 2.35, d - 0.04, d + 0.04, STEEL, { back: true })
  if (near) ctx.wood.box(frame, -1.2, 1.2, 0.42, 0.5, back + 0.15, back + 0.55, rgb('#7a5a3c'))
  ctx.pane.poly([frame.at(-w, 0.15, back), frame.at(w, 0.15, back), frame.at(w, 2.3, back), frame.at(-w, 2.3, back)], [facing[0], 0, facing[1]], [1, 1, 1])
  ctx.field.add(...frame.at(0, 2.1, (back + front) / 2), '#e8f0ff', 9, 7)
  const [p, q] = [spot(frame, -w, back), spot(frame, w, back)]
  ctx.colliders.push({ from: [p.x, p.z], to: [q.x, q.z], r: 0.1 })
}

function spot(frame, s, d) {
  const [x, , z] = frame.at(s, 0, d)
  return { x, z }
}
