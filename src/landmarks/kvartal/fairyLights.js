import { STEEL, WHITE } from './look.js'

const WARM = [2.7, 1.62, 0.6]

/** Curtain of warm lights that stands out from the wall, between white lamps above and below it. */
export function lightCurtain(ctx, wall, s, y0, y1, d, random, far) {
  if (!far) for (const y of [y0 - 0.1, y1 + 0.02]) ctx.metal.box(wall, s - 0.04, s + 0.04, y, y + 0.08, d, d + 1.6, STEEL, { back: true })
  if (!far) for (const y of [y0 - 0.28, y1 + 0.25]) for (const e of [0.35, 1.15]) ctx.glow.box(wall, s - 0.4, s + 0.4, y, y + 0.06, d + e, d + e + 0.16, WHITE, { back: true })
  for (let e = 0.2; e < 1.55; e += 0.1) {
    for (let y = y0 + random() * 0.15; y < y1; y += 0.08 + random() * 0.08) {
      ctx.bulbs.add(...wall.at(s + (random() - 0.5) * 0.12, y, d + e), WARM, 0.04, 0.35)
    }
  }
  ctx.field.add(...wall.at(s, (y0 + y1) / 2, d + 1), '#ffc27a', 7, 8)
}

/** Fringe of warm lights along the edge of a canopy. The strands have different lengths. */
export function fringe(ctx, wall, s0, s1, y, d, random, longest = 0.55) {
  for (let s = s0; s < s1; s += 0.15) {
    const drop = 0.12 + random() ** 1.5 * longest
    for (let h = 0; h < drop; h += 0.12) ctx.bulbs.add(...wall.at(s + random() * 0.05, y - h, d + random() * 0.05), WARM, 0.032, 0.35)
  }
}
