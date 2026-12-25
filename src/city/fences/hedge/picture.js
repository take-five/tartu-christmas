import { rng } from '../../../random.js'

/** Texels along one side of a layer, and the metres of hedge that it shows. */
export const SIDE = 512
export const METRES = 0.7
/** The layers: thin bare twigs, and flat sprays of green needles. */
export const LAYER = { bare: 0, green: 1 }

/**
 * Draws a line with round ends. It goes on at the opposite edge, so the picture repeats without a seam.
 * The channels are: how light the twig is, snow, the side to which it leans, and how much of the texel it covers.
 */
function stroke(out, [x0, y0], [x1, y1], width, [light, snow, lean]) {
  const r = width / 2
  const [dx, dy] = [x1 - x0, y1 - y0]
  const long = dx * dx + dy * dy || 1
  for (let y = Math.floor(Math.min(y0, y1) - r); y <= Math.max(y0, y1) + r + 1; y++) for (let x = Math.floor(Math.min(x0, x1) - r); x <= Math.max(x0, x1) + r + 1; x++) {
    const t = Math.max(0, Math.min(1, ((x - x0) * dx + (y - y0) * dy) / long))
    const cover = Math.min(1, r + 0.5 - Math.hypot(x - x0 - dx * t, y - y0 - dy * t))
    if (cover <= 0) continue
    const i = ((y & (SIDE - 1)) * SIDE + (x & (SIDE - 1))) * 4
    const values = [light, snow, lean]
    for (let c = 0; c < 3; c++) out[i + c] += (values[c] - out[i + c]) * cover
    out[i + 3] = Math.max(out[i + 3], cover)
  }
}

const step = ([x, y], angle, length) => [x + Math.sin(angle) * length, y + Math.cos(angle) * length]
const leanOf = (angle) => 0.5 + 0.45 * Math.sin(angle)

/** A bent twig that gets thinner, with side twigs and snow in some of the forks. `y` goes up. */
function twig(out, random, from, angle, length, width, light, forks) {
  const parts = 5
  let at = from
  for (let k = 0; k < parts; k++) {
    angle += random.range(-0.22, 0.22)
    const to = step(at, angle, length / parts)
    const w = width * (1 - (0.6 * k) / parts)
    stroke(out, at, to, w, [light * 0.55, 0, leanOf(angle)])
    // The upper left side is lighter, and that makes the twig look round.
    stroke(out, [at[0] - w * 0.22, at[1] + w * 0.12], [to[0] - w * 0.22, to[1] + w * 0.12], w * 0.5, [light, 0, leanOf(angle)])
    if (forks) {
      const turn = random() < 0.5 ? -1 : 1
      twig(out, random, to, angle + turn * random.range(0.45, 0.95), length * random.range(0.25, 0.45), w * 0.7, light * random.range(0.85, 1.2), 0)
      if (random() < 0.16) stroke(out, [to[0] - 2, to[1] + w * 0.6], [to[0] + 3, to[1] + w * 0.6], random.range(3, 6), [0.9, 1, 0.5])
    }
    at = to
  }
}

/** A flat spray: a stem with short round lobes on both sides, lighter towards the tips. */
function spray(out, random, from, angle, length, light) {
  const lobes = 6
  for (let k = 0; k <= lobes; k++) {
    const t = k / lobes
    const at = step(from, angle, length * t)
    const reach = length * 0.42 * (1 - t * 0.7)
    for (const turn of k === lobes ? [0] : [-1, 1]) {
      const a = angle + turn * random.range(0.5, 0.85)
      const tone = light * (0.62 + 0.45 * t) * random.range(0.8, 1.2)
      const middle = step(at, a, reach * 0.55)
      stroke(out, at, middle, 4.2, [tone * 0.7, 0, leanOf(a)])
      stroke(out, middle, step(middle, a - turn * 0.25, reach * 0.45), 3.2, [tone * 1.1, 0, leanOf(a)])
    }
  }
  if (random() < 0.05) stroke(out, step(from, angle, length * 0.55), step(from, angle + 0.3, length * 0.85), random.range(4, 8), [0.9, 1, 0.5])
}

/** Places from these two shares lie at even distances, so the picture has no large holes. */
const spread = (k, share) => ((k * share) % 1) * SIDE

/** The two layers one after the other, as bytes. The twigs that are drawn last are in front, and get more light. */
export function hedgePicture() {
  const texels = SIDE * SIDE * 4
  const bytes = new Uint8Array(texels * 2)
  const draw = {
    [LAYER.bare]: (out, random, from, t) => twig(out, random, from, random.range(-0.9, 0.9), random.range(70, 170), random.range(2.6, 5), (0.3 + 0.55 * t) * random.range(0.75, 1.25), 1),
    [LAYER.green]: (out, random, from, t) => spray(out, random, from, random.range(-1.1, 1.1), random.range(26, 52), (0.22 + 0.6 * t) * random.range(0.75, 1.25)),
  }
  const count = { [LAYER.bare]: 340, [LAYER.green]: 900 }
  for (const layer of Object.values(LAYER)) {
    const out = new Float32Array(texels)
    // An empty texel has the mean colour, because the filter also reads the texels beside a twig.
    for (let i = 0; i < texels; i += 4) out.set([0.35, 0, 0.5, 0], i)
    const random = rng(29 + layer)
    for (let k = 0; k < count[layer]; k++) draw[layer](out, random, [spread(k, 0.7549), spread(k, 0.5698)], k / count[layer])
    for (let i = 0; i < texels; i++) bytes[layer * texels + i] = Math.round(255 * Math.max(0, Math.min(1, out[i])))
  }
  return bytes
}
