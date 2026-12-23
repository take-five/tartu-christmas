import { SNOW } from '../../city/building.js'
import { paving } from './shapes.js'

/** Upright boards with gaps between them. From afar there are fewer and wider boards. */
export function slats(builder, wall, { s0 = 0, s1 = wall.length, y0, y1, step, width, d = 0, depth = 0.05, colour, far }) {
  const k = far ? 3 : 1
  const count = Math.max(1, Math.round((s1 - s0) / (step * k)))
  const pitch = (s1 - s0) / count
  for (let i = 0; i < count; i++) {
    const s = s0 + (i + 0.5) * pitch
    builder.box(wall, s - (width * k) / 2, s + (width * k) / 2, y0, y1, d, d + depth, colour, { back: true })
  }
}

/** A stack of chairs that stays outside in winter, with snow on the top seat. */
export function chairStack(ctx, wall, { s, d, y, colour, count = 5, far }) {
  const [a, b, front, back] = [s - 0.24, s + 0.24, d + 0.46, d]
  const top = y + 0.44 + count * 0.09
  if (far) ctx.metal.box(wall, a, b, y + 0.4, top, back, front, colour, { back: true })
  else {
    for (let k = 0; k < count; k++) ctx.metal.box(wall, a, b, y + 0.42 + k * 0.09, y + 0.46 + k * 0.09, back, front, colour, { back: true })
    for (const [u, v] of [[a, back], [b - 0.03, back], [a, front - 0.03], [b - 0.03, front - 0.03]]) ctx.metal.box(wall, u, u + 0.03, y, top, v, v + 0.03, colour, { back: true })
    ctx.metal.box(wall, a, b, top + 0.1, top + 0.42, back, back + 0.03, colour, { back: true })
  }
  ctx.snow.box(wall, a, b, top, top + 0.06, back + 0.03, front, SNOW, { back: true })
  const [x, , z] = wall.at(s, 0, d + 0.23)
  ctx.colliders.push({ x, z, r: 0.3 })
}

/** Wooden deck that lies on the ground, with snow that nobody has cleared at the wall. */
export function deckBoards(ctx, wall, { s0, s1, d0, d1, ground, colour, snow = 0.35 }) {
  paving(ctx.wood, wall, { s0, s1, d0, d1, ground, lift: 0.07, step: 2, colour })
  if (snow) paving(ctx.snow, wall, { s0, s1, d0, d1: d0 + (d1 - d0) * snow, ground, lift: 0.1, step: 2, colour: SNOW })
}
