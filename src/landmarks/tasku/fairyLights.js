const COOL = [3.4, 4.1, 5.6]

/** Net of cool white lamps on an edge: short strings of different lengths, close together. */
export function fairyLights(ctx, wall, { s0, s1, y, d, drop = 0.42, step = 0.11, random }) {
  for (let s = s0; s < s1; s += step * (0.7 + 0.6 * random())) {
    // The net hangs in shallow bows between its hooks.
    const long = drop * (0.35 + 0.65 * random()) * (0.75 + 0.25 * Math.sin(s * 1.9))
    for (let h = 0.04 * random(); h < long; h += 0.1 + 0.05 * random()) {
      ctx.bulbs.add(...wall.at(s + (random() - 0.5) * 0.09, y - h, d + random() * 0.05), COOL, 0.022, 0.12)
    }
  }
}
