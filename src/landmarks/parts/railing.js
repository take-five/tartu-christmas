import { steps, sweep } from './span.js'

/**
 * Railing along s at a fixed d. `height(s)` is the surface that it stands on.
 * `rails` is a list of [y, thickness]. `bars` is the spacing of thin uprights. `lean` moves the top of each one along the railing.
 */
export function railing(ctx, frame, { s0, s1, d, height, posts = 2.4, post = 0.05, top = 1.1, rails, bars = 0, lean = 0, colour, handrail = colour, far }) {
  const path = (y) => steps(s0, s1, Math.max(1, Math.round((s1 - s0) / (far ? 12 : 4)))).map((s) => [s, height(s) + y])
  const list = far ? rails.slice(-1) : rails
  list.forEach(([y, t], i) => sweep(ctx.metal, frame, path(y), { below: t, d0: d - t * 0.7, d1: d + t * 0.7, colour: i === list.length - 1 ? handrail : colour, caps: false }))
  const spots = steps(s0, s1, Math.max(1, Math.round((s1 - s0) / (far ? posts * 3 : posts))))
  for (const s of spots) ctx.metal.box(frame, s - post, s + post, height(s), height(s) + top, d - post, d + post, colour, { back: true })
  if (far || !bars) return
  for (const s of steps(s0, s1 - lean, Math.round((s1 - s0) / bars))) {
    const y = height(s)
    const [a, b] = [y + 0.1, y + top - 0.05]
    // Flat crossed strips. Each one has two faces, because people see a railing from both sides.
    for (const k of [-1, 1]) {
      ctx.metal.poly([frame.at(s - 0.012, a, d), frame.at(s + 0.012, a, d), frame.at(s + lean + 0.012, b, d), frame.at(s + lean - 0.012, b, d)], [frame.n[0] * k, 0, frame.n[1] * k], colour)
      ctx.metal.poly([frame.at(s, a, d - 0.012), frame.at(s, a, d + 0.012), frame.at(s + lean, b, d + 0.012), frame.at(s + lean, b, d - 0.012)], [frame.r[0] * k, 0, frame.r[1] * k], colour)
    }
  }
}

/** Colliders in a row, because the walker only knows circles. */
export function blockLine(ctx, frame, s0, s1, d, r) {
  for (const s of steps(s0, s1, Math.ceil((s1 - s0) / r))) {
    const [x, , z] = frame.at(s, 0, d)
    ctx.colliders.push({ x, z, r })
  }
}
