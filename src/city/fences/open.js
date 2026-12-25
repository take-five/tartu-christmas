import { rgb } from '../../geo/MeshBuilder.js'

const SNOW = rgb('#c9d2e0')
const POST = 0.025
const ROD_GAP = 0.14

/** A flat strip with two sides. `fabric` is drawn from both sides, so a wire needs one face. */
const strip = (ctx, frame, s0, s1, y0, y1, colour) => ctx.fabric.poly([[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(([s, y]) => frame.at(s, y)), [frame.n[0], 0, frame.n[1]], colour)
const post = (ctx, { frame, a, drop }, top, colour, half = POST) => ctx.metal.box(frame, a - half, a + half, -drop, top, -half, half, colour, { back: true, bottom: false })
const snowOn = (ctx, frame, s0, s1, y, half) => ctx.snow.poly([[s0, -half], [s1, -half], [s1, half], [s0, half]].map(([s, d]) => frame.at(s, y, d)), [0, 1, 0], SNOW)

/** Wire on posts. The wires between the posts are few and light, because a real net is almost clear from some metres away. */
export function meshPanel(ctx, panel, { tall, colour }) {
  const { frame, a, b } = panel
  const paint = rgb(colour)
  post(ctx, panel, tall + 0.04, paint)
  ctx.metal.box(frame, a, b, tall - 0.035, tall, -0.017, 0.017, paint, { back: true })
  snowOn(ctx, frame, a, b, tall + 0.012, 0.02)
  for (const share of [0.08, 0.36, 0.68]) strip(ctx, frame, a, b, tall * share, tall * share + 0.012, paint)
}

/** Upright rods between two rails. */
export function rodPanel(ctx, panel, { tall, colour }) {
  const { frame, a, b } = panel
  const paint = rgb(colour)
  post(ctx, panel, tall + 0.06, paint, 0.03)
  for (const y of [0.14, tall - 0.08]) ctx.metal.box(frame, a, b, y, y + 0.04, -0.018, 0.018, paint, { back: true })
  snowOn(ctx, frame, a, b, tall - 0.03, 0.022)
  const count = Math.max(1, Math.round((b - a) / ROD_GAP))
  for (let k = 1; k < count; k++) {
    const s = a + ((b - a) * k) / count
    strip(ctx, frame, s - 0.009, s + 0.009, 0.05, tall, paint)
  }
}

/** The metal beam beside a road. It stays in far tiles, because it is wide and long. */
export function guardPanel(ctx, panel, { tall, colour }, near) {
  const { frame, a, b } = panel
  const paint = rgb(colour)
  if (near) post(ctx, panel, tall - 0.05, paint, 0.05)
  ctx.metal.box(frame, a, b, tall - 0.31, tall, 0.05, 0.1, paint, { back: true, bottom: near })
  if (near) snowOn(ctx, { ...frame, at: (s, y, d) => frame.at(s, y, d + 0.075) }, a, b, tall + 0.02, 0.03)
}
