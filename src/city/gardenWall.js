import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { edge } from '../geo/polygon.js'
import { opening, wallFace } from './facade.js'

const SNOW = rgb('#c9d2e0')
const IRON = rgb('#22272a')
const GATE = rgb('#a9aaa6')
/** The wall goes this far into the ground. */
const FOOT = 0.5
const COPING = 0.12

/** The lowest ground along a line. A garden wall has one level top, and the ground beside it can slope. */
const lowest = ({ ground }, { at, length }) => Math.min(...Array.from({ length: 11 }, (_, k) => ground(...[0, 2].map((i) => at((k / 10) * length, 0)[i]))))

/**
 * A plastered wall with barred arches, piers and a gate of boards, from `walls` in data/streets.
 * `x` is in metres along the line and `y` above the lowest ground beside it. Its line is the face to the right of the way
 * from the first place to the last one.
 */
export function addGardenWall(ctx, { line, height, thick = 0.4, colour, arches = [], piers = [], gate }, city, near) {
  const { a, dir, normal, length } = edge(line, 0)
  const flat = { ...wallFrame(a, dir, normal), length }
  const front = wallFrame(a, dir, normal, lowest(city.terrain, flat))
  ctx.colliders.push({ from: line[0], to: line[1], r: thick / 2 })
  const paint = rgb(colour)
  const back = { ...front, r: front.r.map((v) => -v), n: front.n.map((v) => -v), at: (s, y, d = 0) => front.at(length - s, y, -thick - d) }
  const holes = near ? arches.map(({ x, ...o }) => ({ ...o, s: x, arch: true, through: true })) : []
  const [g0, g1] = gate ? [gate.x - gate.w / 2, gate.x + gate.w / 2] : [length, length]

  for (const [from, to] of [[0, g0], [g1, length]]) {
    if (to - from < 0.05) continue
    const mine = holes.filter((o) => o.s > from && o.s < to).sort((p, q) => p.s - q.s)
    for (const [wall, turned] of [[front, false], [back, true]]) {
      // The two faces have the same holes, and the back one counts from the other end.
      const [s0, s1] = turned ? [length - to, length - from] : [from, to]
      const own = turned ? mine.map((o) => ({ ...o, s: length - o.s })).reverse() : mine
      const cuts = [s0, ...own.slice(1).map((o, i) => (o.s + own[i].s) / 2), s1]
      if (!own.length) wallFace(ctx, wall, [s0, s1, -FOOT, height], null, paint)
      own.forEach((o, i) => opening(ctx, wall, { s0: cuts[i], s1: cuts[i + 1], y0: -FOOT, y1: height }, o, paint))
    }
    for (const o of mine) arch(ctx, front, o, thick, paint)
    for (const [s, side] of [[from, -1], [to, 1]]) ctx.plaster.poly([front.at(s, -FOOT, 0), front.at(s, -FOOT, -thick), front.at(s, height, -thick), front.at(s, height, 0)], [front.r[0] * side, 0, front.r[1] * side], paint)
    cope(ctx, front, from, to, height, thick, paint)
  }
  for (const { x, w, h } of piers) {
    ctx.plaster.box(front, x - w / 2, x + w / 2, -FOOT, h, -thick - 0.08, 0.08, paint, { back: true })
    cope(ctx, front, x - w / 2, x + w / 2, h, thick, paint, 0.08)
  }
  if (gate) {
    const mid = -thick / 2
    const leaf = gate.colour ? rgb(gate.colour) : GATE
    ctx.paint.box(front, g0, g1, 0, gate.h, mid - 0.03, mid + 0.03, leaf, { back: true })
    if (near) for (const y of [0.25, gate.h * 0.5, gate.h - 0.3]) ctx.paint.box(front, g0, g1, y, y + 0.1, mid + 0.03, mid + 0.06, leaf.map((c) => c * 0.8))
    if (gate.arch) gateHead(ctx, front, { ...gate, height, thick, mid }, paint, leaf)
  }
}

/** The wall above a gate with a round top, and the round part of the gate. */
function gateHead(ctx, wall, { x, w, h, height, thick, mid }, colour, leaf) {
  const curve = halfCircle({ s: x, y: h, r: w / 2 })
  const { n } = wall
  curve.slice(1).forEach((q, i) => {
    const p = curve[i]
    for (const [d, side] of [[0, 1], [-thick, -1]]) ctx.plaster.poly([wall.at(...p, d), wall.at(...q, d), wall.at(q[0], height, d), wall.at(p[0], height, d)], [n[0] * side, 0, n[1] * side], colour)
    for (const side of [1, -1]) ctx.paint.poly([wall.at(...p, mid + side * 0.03), wall.at(...q, mid + side * 0.03), wall.at(x, h, mid + side * 0.03)], [n[0] * side, 0, n[1] * side], leaf)
  })
  soffit(ctx, wall, curve, [x, h], thick, colour)
  cope(ctx, wall, x - w / 2, x + w / 2, height, thick, colour)
}

function cope(ctx, wall, s0, s1, y, thick, colour, more = 0) {
  const [d0, d1] = [-thick - more - 0.07, more + 0.07]
  ctx.plaster.box(wall, s0, s1, y, y + COPING, d0, d1, colour, { back: true })
  ctx.snow.box(wall, s0, s1, y + COPING, y + COPING + 0.09, d0 + 0.02, d1 - 0.02, SNOW, { back: true, bottom: false })
}

const STEPS = 8
/** Places on the upper half of a circle, from the left to the right. */
const halfCircle = ({ s, y, r }) => Array.from({ length: STEPS + 1 }, (_, k) => {
  const a = Math.PI * (1 - k / STEPS)
  return [s + Math.cos(a) * r, y + Math.sin(a) * r]
})

/** The faces between the front and the back of a wall, along the edge of a hole. */
function soffit(ctx, wall, outline, centre, thick, colour) {
  outline.slice(1).forEach((q, i) => {
    const p = outline[i]
    const [ds, dy] = [centre[0] - (p[0] + q[0]) / 2, centre[1] - (p[1] + q[1]) / 2]
    const far = Math.hypot(ds, dy)
    ctx.plaster.poly([wall.at(...p, 0), wall.at(...q, 0), wall.at(...q, -thick), wall.at(...p, -thick)], [(wall.r[0] * ds) / far, dy / far, (wall.r[1] * ds) / far], colour.map((c) => c * 0.8))
  })
}

/** The inside of an arch, its sill and its upright iron bars. */
function arch(ctx, wall, { s, w, y, h }, thick, colour) {
  const outline = [[s - w / 2, y], ...halfCircle({ s, y: y + h, r: w / 2 }), [s + w / 2, y]]
  soffit(ctx, wall, outline, [s, y + h], thick, colour)
  ctx.plaster.box(wall, s - w / 2 - 0.12, s + w / 2 + 0.12, y - 0.1, y, -thick, 0.1, colour.map((c) => c * 0.75))
  ctx.snow.box(wall, s - w / 2 + 0.03, s + w / 2 - 0.03, y, y + 0.04, -thick * 0.4, 0.08, SNOW)
  const count = Math.round(w / 0.13)
  for (let k = 1; k < count; k++) {
    const u = -w / 2 + (w * k) / count
    ctx.metal.box(wall, s + u - 0.012, s + u + 0.012, y, y + h + Math.sqrt((w / 2) ** 2 - u ** 2), -thick / 2 - 0.012, -thick / 2 + 0.012, IRON, { back: true })
  }
}
