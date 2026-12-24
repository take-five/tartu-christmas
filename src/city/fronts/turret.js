import { pane } from '../../landmarks/parts/building.js'
import { paneFrame } from './paneFrame.js'

const SIDES = 16
const EAVES = 0.22
/** The foot of the console is this share of the turret's width. */
const FOOT = 0.72
/** The sides with glass, counted from the front. */
const GLAZED = [-3, 0, 3]

/**
 * A round turret at a corner, with its middle `back` metres behind the wall. It hangs from `y` to `y + h` under a cone of the
 * height `roof`. Below it, a `console` of the given height becomes narrower towards the wall.
 */
export function turret(ctx, wall, { s, w, y, h, roof, back = 0, floors = 1, console: under = 0 }, { face, trim, frame, cover, skin, near, room }) {
  const [radius, eave] = [w / 2, y + h]
  const angle = (k) => (Math.PI * 2 * k) / SIDES
  const at = (k, r, height) => wall.at(s + Math.sin(angle(k)) * r, height, Math.cos(angle(k)) * r - back)
  const out = (k) => [0, 1].map((i) => wall.r[i] * Math.sin(angle(k)) + wall.n[i] * Math.cos(angle(k)))
  const ring = (r, height) => Array.from({ length: SIDES }, (_, k) => at(k - 0.5, r, height))
  const band = (k, builder, [r0, y0], [r1, y1], colour) => {
    const [a, b] = [k - 0.5, k + 0.5]
    const [nx, nz] = out(k)
    const [rise, run] = [y1 - y0, r0 - r1]
    const length = Math.hypot(rise, run)
    const corners = [at(a, r0, y0), at(b, r0, y0), at(b, r1, y1), at(a, r1, y1)]
    builder.poly(r1 ? corners : corners.slice(0, 3), [(nx * rise) / length, run / length, (nz * rise) / length], colour)
  }
  ctx.roof.surface = skin
  for (let k = 0; k < SIDES; k++) {
    if (under) band(k, ctx.plaster, [radius * FOOT, y - under], [radius, y], face)
    band(k, ctx.plaster, [radius, y], [radius, eave], face)
    band(k, ctx.roof, [radius + EAVES, eave], [0, eave + roof], cover)
    if (near) for (let floor = 0; floor < floors; floor++) band(k, ctx.plaster, [radius + 0.06, y + (floor * h) / floors], [radius + 0.05, y + (floor * h) / floors + 0.16], trim)
  }
  ctx.plaster.poly(ring(under ? radius * FOOT : radius, y - under), [0, -1, 0], face)
  ctx.plaster.poly(ring(radius + EAVES, eave), [0, -1, 0], trim)

  const half = radius * Math.sin(Math.PI / SIDES)
  const flat = radius * Math.cos(Math.PI / SIDES)
  for (const k of GLAZED) {
    const n = out(k)
    const r = [wall.r[0] * Math.cos(angle(k)) - wall.n[0] * Math.sin(angle(k)), wall.r[1] * Math.cos(angle(k)) - wall.n[1] * Math.sin(angle(k))]
    const middle = wall.at(s + Math.sin(angle(k)) * flat, 0, Math.cos(angle(k)) * flat - back)
    const base = wall.at(0, 0, 0)[1]
    const side = { r, n, at: (a, height, d = 0) => [middle[0] + r[0] * a + n[0] * d, base + height, middle[2] + r[1] * a + n[1] * d] }
    for (let floor = 0; floor < floors; floor++) {
      const low = y + (floor * h) / floors
      const glass = [-half * 1.15, half * 1.15, low + 0.3, low + Math.min(h / floors - 0.4, 2.3)]
      pane(ctx, side, ...glass, ...room(), 0.06)
      if (near) paneFrame(ctx, side, glass, 0.06, frame)
    }
  }
}
