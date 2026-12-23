import { rgb } from '../../geo/MeshBuilder.js'
import { bar } from '../facade/windows.js'
import { ROOF, surfaceValue } from '../wallSurfaces.js'

const SNOW = rgb('#c9d2e0')
const WALL = [-0.28, 0.05]
const POST = 2.6

/** A piece of wall or a railing of stone on top of the cornice. */
export function attic(ctx, wall, { s, w, y, h, kind = 'wall', d = 0 }, colour, near) {
  const [l, r, top] = [s - w / 2, s + w / 2, y + h]
  const [d0, d1] = [WALL[0], WALL[1] + d]
  const block = (a, b, y0, y1, more = 0) => ctx.plaster.box(wall, a, b, y0, y1, d0 - more, d1 + more, colour, { back: true })
  if (near) ctx.snow.box(wall, l, r, top, top + 0.05, d0 + 0.01, d1 - 0.01, SNOW)
  if (kind === 'wall') {
    block(l, r, y, top - 0.14)
    return block(l - 0.06, r + 0.06, top - 0.14, top, 0.06)
  }
  block(l, r, y, y + 0.12)
  block(l, r, top - 0.12, top)
  const posts = Math.max(1, Math.round(w / POST))
  const out = [wall.n[0], 0, wall.n[1]]
  for (let k = 0; k <= posts; k++) {
    const at = l + 0.2 + ((w - 0.4) * k) / posts
    block(at - 0.2, at + 0.2, y, top + 0.02, 0.02)
    if (!near || k === posts) continue
    const width = (w - 0.4) / posts - 0.4
    const count = Math.round(width / 0.3)
    for (let i = 0; i < count; i++) {
      const c = at + 0.2 + ((i + 0.5) / count) * width
      for (const side of [1, -1]) ctx.plaster.poly([wall.at(c - 0.07, y + 0.12, -0.1), wall.at(c + 0.07, y + 0.12, -0.1), wall.at(c + 0.07, top - 0.12, -0.1), wall.at(c - 0.07, top - 0.12, -0.1)], out.map((v) => v * side), colour)
    }
  }
}

/**
 * The steep lower part of a mansard roof: from `out` in front of the wall at the eave back
 * to the roof edges in `tops`, which can lie `d` behind the wall.
 */
export function mansard(ctx, wall, tops, eave, { out = 0.3, cover = 'sheet', to = -Infinity }, colour, { skin, seed, wall: masonry }, roofAt) {
  const usual = ctx.roof.surface
  ctx.plaster.surface = skin.trim
  ctx.roof.surface = surfaceValue(ROOF[cover], seed)
  for (const { s0, s1, d, ...edge } of tops) {
    const [y0, y1] = [Math.max(edge.y0, to), Math.max(edge.y1, to)]
    const high = (y0 + y1) / 2 - eave
    if (high < 0.05) continue
    const deep = out - d
    const length = Math.hypot(high, deep)
    ctx.roof.poly([wall.at(s0, eave + 0.03, out), wall.at(s1, eave + 0.03, out), wall.at(s1, y1, d), wall.at(s0, y0, d)], [(wall.n[0] * high) / length, deep / length, (wall.n[1] * high) / length], colour)
    for (const [s, y, side] of [[s0, y0, -1], [s1, y1, 1]]) ctx.plaster.poly([wall.at(s, eave + 0.03, d), wall.at(s, eave + 0.03, out), wall.at(s, y, d)], [wall.r[0] * side, 0, wall.r[1] * side], colour)
    if (y0 + y1 > edge.y0 + edge.y1 + 0.2) lid(ctx, wall, { s0, s1, y0, y1, d, eave }, { colour, masonry }, roofAt)
  }
  ctx.plaster.poly([wall.at(0, eave, 0), wall.at(wall.length, eave, 0), wall.at(wall.length, eave, out), wall.at(0, eave, out)], [0, -1, 0], colour)
  ctx.roof.surface = usual
}

const LID = { step: 0.1, reach: 4 }
/** Closes the hole of the survey from the upper edge of a mansard back to the place where the measured roof starts. */
function lid({ roof, plaster }, wall, { s0, s1, y0, y1, d, eave }, { colour, masonry }, roofAt) {
  const [x, y] = [(s0 + s1) / 2, Math.min(y0, y1)]
  for (let back = LID.step; back < LID.reach; back += LID.step) {
    const [px, , pz] = wall.at(x, 0, d - back)
    const top = roofAt(px, pz)
    if (top === null || top < y) continue
    const [rise, far] = [top - (y0 + y1) / 2, d - back - LID.step]
    const length = Math.hypot(rise, d - far)
    // The next wall has the same hole at the corner.
    for (const [s, high, side] of [[s0, y0, -1], [s1, y1, 1]]) {
      const out = [wall.r[0] * side, 0, wall.r[1] * side]
      roof.poly([wall.at(s, eave, d), wall.at(s, eave, far), wall.at(s, top, far), wall.at(s, high, d)], out, colour)
      plaster.poly([wall.at(s, 0, d), wall.at(s, 0, far), wall.at(s, eave, far), wall.at(s, eave, d)], out, masonry)
    }
    return void roof.poly([wall.at(s0, y0, d), wall.at(s1, y1, d), wall.at(s1, top, far), wall.at(s0, top, far)], [(wall.n[0] * rise) / length, (d - far) / length, (wall.n[1] * rise) / length], colour)
  }
}

/** The upper edge of a dormer as [s, y] from its left to its right lower corner, for a middle at 0 and a foot at 0. */
function outline(kind, w, h) {
  const half = w / 2
  if (kind === 'box') return [[-half, 0], [-half, h], [half, h], [half, 0]]
  if (kind === 'tri') return [[-half, 0], [-half, h - half * 0.7], [0, h], [half, h - half * 0.7], [half, 0]]
  const rise = kind === 'eye' ? h : Math.min(h, w * 0.32)
  const arc = Array.from({ length: 7 }, (_, k) => [-Math.cos((Math.PI * k) / 6) * half, h - rise + Math.sin((Math.PI * k) / 6) * rise])
  return kind === 'eye' ? arc : [[-half, 0], ...arc, [half, 0]]
}

/**
 * A window that stands on the roof, `back` metres behind the wall. `roofAt(x, z)` is the height of the roof.
 * Its roof and its sides go back until the roof covers them.
 */
export function dormer(ctx, wall, { s, back = 0.4, y, w, h, kind }, { face, cover, frame, light, seed, roofAt, near, look }) {
  ctx.roof.surface = look.roofSkin
  const above = (at, d) => {
    const [x, , z] = wall.at(at, 0, d)
    return roofAt(x, z)
  }
  const heights = [s - w / 2, s, s + w / 2].map((at) => above(at, -back)).filter((v) => v !== null)
  const foot = y ?? (heights.length ? Math.min(...heights) : 0) - 0.05
  const behind = (at, up) => {
    let d = -back - 0.2
    while (d > -back - 6 && (above(at, d) ?? -Infinity) < up) d -= 0.2
    return d
  }
  const edge = outline(kind, w, h).map(([a, up]) => [s + a, foot + up])
  const out = [wall.n[0], 0, wall.n[1]]
  ctx.plaster.poly(edge.map(([a, up]) => wall.at(a, up, -back)), out, face)
  for (let k = 1; k < edge.length; k++) {
    const [[a, ya], [b, yb]] = [edge[k - 1], edge[k]]
    const length = Math.hypot(b - a, yb - ya)
    const [along, up] = [(ya - yb) / length, (b - a) / length]
    const builder = up > 0.2 ? ctx.roof : ctx.plaster
    const eaves = up > 0.2 ? 0.12 : 0
    builder.poly([wall.at(a, ya, -back + eaves), wall.at(b, yb, -back + eaves), wall.at(b, yb, behind(b, yb)), wall.at(a, ya, behind(a, ya))], [wall.r[0] * along, up, wall.r[1] * along], up > 0.2 ? cover : face)
  }
  // A wide dormer is a small gable of masonry around its window.
  const rim = w > 2 ? w * 0.24 : Math.min(0.14, w * 0.14)
  const glass = outline(kind, w - rim * 2, h - rim * 2).map(([a, up]) => [s + a, foot + rim + up])
  const [gw, gh] = [w - rim * 2, h - rim * 2]
  ctx.window.poly(glass.map(([a, up]) => wall.at(a, up, -back + 0.02)), out, [1, 1, 1], glass.map(([a, up]) => [0.5 - (a - s) / gw, (up - foot - rim) / gh]), [gw, gh, seed, light])
  if (!near) return
  bar(ctx.paint, wall, s - 0.035, s + 0.035, foot + rim, foot + h - rim, -back + 0.02, -back + 0.05, frame)
  if (kind !== 'eye') bar(ctx.paint, wall, s - gw / 2, s + gw / 2, foot + rim + gh * 0.55, foot + rim + gh * 0.55 + 0.05, -back + 0.02, -back + 0.05, frame)
}
