import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'

const STEEL = rgb('#4d5257')
const RAIL = rgb('#6a645e')
const TIE = rgb('#4b443d')
const SNOW = rgb('#c9d2e0')
const TRODDEN = rgb('#a9b0bc')
const CONCRETE = rgb('#aaa79f')
const WOOD = rgb('#5d5346')
const TAR = rgb('#3b3e44')
const IRON = rgb('#2b3034')
const BLUE = rgb('#1f5fa8')
const DARK = rgb('#17191c')
const WHITE = rgb('#dfe2e4')
const INK = rgb('#1c2226')
const FOOTWAYS = new Set(['footway', 'pedestrian', 'path', 'cycleway', 'track', 'pier'])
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

/**
 * One straight part of a bridge: slab, railings on the outer edges, and a pier where the ground is far below.
 * `noPier` and `noRail` list the parts where a bus would hit them.
 */
export function addDeckPart(ctx, { deck: { kind, line, heights, left, right, rails, noPier, noRail }, i }, terrain, near) {
  const e = edge([line[i], line[i + 1]], 0)
  if (!e.length) return
  const frame = wallFrame(line[i], e.dir, e.normal)
  const [y0, y1] = [heights[i], heights[i + 1]]
  // The normal of a frame points to the right side.
  const [d0, d1] = [-left, right]
  const thick = left + right > 5 ? 0.9 : 0.35
  const [colour, rim] = kind === 'pier' ? [WOOD, 0.02] : [CONCRETE, 0.1]
  const top = (builder, from, to, lift, colour) => builder.poly([frame.at(-0.1, y0 + lift, from), frame.at(e.length + 0.1, y1 + lift, from), frame.at(e.length + 0.1, y1 + lift, to), frame.at(-0.1, y0 + lift, to)], [0, 1, 0], colour)
  if (kind === 'railway') top(ctx.snow, d0, d1, 0, TRODDEN)
  else if (FOOTWAYS.has(kind)) top(ctx.snow, d0, d1, 0.02, TRODDEN)
  else {
    top(ctx.paint, d0 + 0.5, d1 - 0.5, 0, TAR)
    top(ctx.snow, d0, d0 + 0.5, 0.06, TRODDEN)
    top(ctx.snow, d1 - 0.5, d1, 0.06, TRODDEN)
  }
  ctx.plaster.poly([frame.at(0, y0 - thick, d0), frame.at(e.length, y1 - thick, d0), frame.at(e.length, y1 - thick, d1), frame.at(0, y0 - thick, d1)], [0, -1, 0], CONCRETE)
  for (const [d, sign, side] of [[d0, -1, 0], [d1, 1, 1]]) {
    ctx.plaster.poly([frame.at(0, y0 - thick, d), frame.at(e.length, y1 - thick, d), frame.at(e.length, y1 + rim, d), frame.at(0, y0 + rim, d)], [frame.n[0] * sign, 0, frame.n[1] * sign], colour)
    if (!rails[side] || noRail?.[side].includes(i)) continue
    railing(ctx, frame, e.length, y0, y1, d - 0.08 * sign, near)
    const [a, b] = [frame.at(0, 0, d - 0.08 * sign), frame.at(e.length, 0, d - 0.08 * sign)]
    ctx.colliders.push({ from: [a[0], a[2]], to: [b[0], b[2]], r: 0.1, y0: Math.min(y0, y1) - 1 })
  }
  // The ends of a pier stand free in the water, and those of a bridge lie in the ground.
  if (kind === 'pier') for (const [s, y, sign] of [[0, y0, -1], [e.length, y1, 1]]) ctx.plaster.poly([frame.at(s, y - thick, d0), frame.at(s, y - thick, d1), frame.at(s, y + rim, d1), frame.at(s, y + rim, d0)], [frame.r[0] * sign, 0, frame.r[1] * sign], colour)
  const [x, , z] = frame.at(e.length / 2, 0)
  const soil = terrain.bed(x, z)
  if (i % 4 !== 2 || noPier?.includes(i) || (y0 + y1) / 2 - thick - soil < 2.2) return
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

/** Lower and upper edge of the name on a stop sign, and of the board with the lines under the roof of a shelter. */
export const STOP_TEXT = { name: [2.12, 2.28], board: [2, 2.3] }
/** Half width of a shelter, and its back and front wall. */
const [HALF, BACK, FRONT] = [1.7, -2.4, -1]
const POLE = 1.98
/** The plate hangs beside its pole, on the side away from the street, so the pole does not cover the text. */
const PLATE = -0.33

/** The frame of a stop: s goes ahead along the street, and d towards the street. */
export function stopFrame({ x, z, turn }, ground) {
  const facing = [-Math.sin(turn), -Math.cos(turn)]
  return wallFrame([x, z], [-facing[1], facing[0]], facing, ground(x, z))
}

/** The faces of a stop with text, for a person who comes from behind and from ahead: { kind, corners }. The corners start at the lower left. */
export function stopFaces(stop, ground) {
  const frame = stopFrame(stop, ground)
  const both = (kind, s, thick, d0, d1) => [-1, 1].map((side) => {
    const [y0, y1] = STOP_TEXT[kind]
    const [left, right] = side < 0 ? [d1, d0] : [d0, d1]
    const at = s + side * (thick / 2 + 0.004)
    return { kind, normal: [frame.r[0] * side, 0, frame.r[1] * side], corners: [frame.at(at, y0, left), frame.at(at, y0, right), frame.at(at, y1, right), frame.at(at, y1, left)] }
  })
  return [...both('name', POLE, 0.03, PLATE - 0.27, PLATE + 0.27), ...(stop.shelter ? both('board', HALF, 0.06, BACK + 0.25, FRONT - 0.05) : [])]
}

/** A sign with a bus on a white field, and a glass shelter where the map has one. `turn` is the direction to the street. */
export function addStop(ctx, stop, ground, near) {
  const { shelter } = stop
  const frame = stopFrame(stop, ground)
  ctx.metal.box(frame, POLE - 0.03, POLE + 0.03, 0, 2.95, -0.03, 0.03, STEEL, { back: true })
  const plate = [POLE - 0.015, POLE + 0.015]
  ctx.paint.box(frame, ...plate, 2.1, 2.9, PLATE - 0.29, PLATE + 0.29, BLUE, { back: true })
  for (const side of [-1, 1]) {
    const face = (y0, y1, d0, d1, lift, colour) => {
      const s = side < 0 ? plate[0] - lift : plate[1] + lift
      ctx.paint.poly([[y0, d0], [y0, d1], [y1, d1], [y1, d0]].map(([y, d]) => frame.at(s, y, PLATE + d)), [frame.r[0] * side, 0, frame.r[1] * side], colour)
    }
    face(2.34, 2.84, -0.23, 0.23, 0.003, WHITE)
    if (!near) continue
    face(2.5, 2.7, -0.19, 0.19, 0.006, INK)
    for (let d = -0.17; d < 0.15; d += 0.068) face(2.6, 2.67, d, d + 0.052, 0.009, WHITE)
    for (const d of [-0.11, 0.11]) face(2.465, 2.52, d - 0.03, d + 0.03, 0.008, INK)
  }
  ctx.colliders.push({ ...spot(frame, POLE, 0), r: 0.1 })
  if (!shelter) return
  const [w, back, front] = [HALF, BACK, FRONT]
  const bar = (s, d, size = 0.03) => ctx.metal.box(frame, s - size, s + size, 0, 2.35, d - size, d + size, DARK, { back: true })
  ctx.metal.box(frame, -w - 0.1, w + 0.1, 2.35, 2.43, back - 0.1, front + 0.2, DARK, { back: true })
  ctx.snow.box(frame, -w - 0.08, w + 0.08, 2.43, 2.53, back - 0.08, front + 0.18, SNOW, { back: true })
  ctx.metal.box(frame, w - 0.03, w + 0.03, ...STOP_TEXT.board, back + 0.2, front, DARK, { back: true })
  if (near) {
    for (const s of [-w, w]) for (const d of [back, front]) bar(s, d)
    for (const s of [-w / 3, w / 3]) bar(s, back, 0.02)
    for (const y of [0.12, 2.28]) ctx.metal.box(frame, -w, w, y, y + 0.04, back - 0.02, back + 0.02, DARK, { back: true })
    ctx.wood.box(frame, -1.2, 1.2, 0.42, 0.48, back + 0.2, back + 0.6, rgb('#7a5a3c'))
    // A rail at each end of the bench.
    for (const s of [-1.24, 1.24]) for (const [y0, y1, d0, d1] of [[0, 0.68, back + 0.2, back + 0.24], [0, 0.68, back + 0.56, back + 0.6], [0.65, 0.69, back + 0.2, back + 0.6]]) ctx.metal.box(frame, s - 0.02, s + 0.02, y0, y1, d0, d1, DARK, { back: true })
  }
  const facing = frame.n
  ctx.pane.poly([frame.at(-w, 0.15, back), frame.at(w, 0.15, back), frame.at(w, 2.3, back), frame.at(-w, 2.3, back)], [facing[0], 0, facing[1]], [1, 1, 1])
  ctx.field.add(...frame.at(0, 2.1, (back + front) / 2), '#e8f0ff', 9, 7)
  const [p, q] = [spot(frame, -w, back), spot(frame, w, back)]
  ctx.colliders.push({ from: [p.x, p.z], to: [q.x, q.z], r: 0.1 })
}

function spot(frame, s, d) {
  const [x, , z] = frame.at(s, 0, d)
  return { x, z }
}
