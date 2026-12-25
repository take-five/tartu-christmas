import { rgb } from '../../../geo/MeshBuilder.js'
import { chance } from '../chance.js'
import { LAYER } from './picture.js'

const SNOW = rgb('#c9d2e0')
const PIECE = 0.4
const SNOW_DEPTH = 0.09
/** The foot is this far below the ground. */
const FOOT = 0.15
/** The strip with the tips of the twigs is this high. A low hedge has short tips. */
const tipsOf = (tall) => Math.min(0.24, 0.1 + tall * 0.08)

/** The section of a side from the foot to the top edge: share of the height, and share of half the thickness. */
const SECTION = [[0, 0.8], [0.5, 1], [0.9, 0.96], [1, 0.78]]

/**
 * One panel of a clipped hedge near the player: an uneven body, a strip of twig tips along both top edges, and snow in
 * lumps on the top. The twigs are in the picture of the material, see material.js.
 */
export function hedgePanel(ctx, { frame, a, b }, { tall, colour, half, ground }) {
  const paint = rgb(colour)
  // The other barriers have level panels with steps between them. Branches follow the slope.
  const at = (s, y, d) => {
    const [x, , z] = frame.at(s, 0)
    const [px, , pz] = frame.at(s, 0, d)
    return [px, ground(x, z) + y, pz]
  }
  const { hedge, snow } = ctx
  const { r, n } = frame
  hedge.surface = paint[1] > paint[0] ? LAYER.green : LAYER.bare
  const steps = Math.max(1, Math.round((b - a) / PIECE))
  // The shape comes from the place, so two panels have the same outline where they meet.
  const cuts = Array.from({ length: steps + 1 }, (_, k) => {
    const s = a + ((b - a) * k) / steps
    const [x, , z] = frame.at(s, 0).map((v) => Math.round(v * 5))
    const [w, h] = [half * (0.88 + chance(x, z) * 0.18), tall * (0.95 + chance(x, z, 1) * 0.08)]
    const side = (d) => SECTION.map(([up, out], i) => ({ d: d * w * out, y: i ? h * up : -FOOT, up }))
    const tips = (d) => [{ d: d * w * 0.8, y: h - 0.05, up: 1.001 }, { d: d * w * 0.88, y: h - 0.05 + tipsOf(tall), up: 2 }]
    return { s, h, sides: [1, -1].map((d) => ({ body: side(d), tips: tips(d) })), ridge: at(s, h + SNOW_DEPTH * (0.6 + chance(x, z, 2) * 0.9), w * (chance(x, z, 3) - 0.5) * 0.6) }
  })
  const point = (s, { d, y }) => at(s, y, d)
  /** A sheet between two lists of points that go up. */
  const sheet = (p, left, q, right, out, uOf) => {
    for (let i = 1; i < left.length; i++) {
      const corners = [[p, left[i - 1]], [q, right[i - 1]], [q, right[i]], [p, left[i]]]
      hedge.poly(corners.map(([cut, c]) => point(cut.s, c)), out, paint, corners.map(([cut, c]) => [uOf(cut, c), c.y]), corners.map(([, c]) => c.up))
    }
  }
  for (let k = 0; k < steps; k++) {
    const [p, q] = [cuts[k], cuts[k + 1]]
    ;[1, -1].forEach((d, i) => {
      const out = [n[0] * d, 0, n[1] * d]
      // The shader finds the way along the hedge from the normal, so the picture runs the same way.
      const way = Math.sign(out[2] * r[0] - out[0] * r[1])
      const uOf = (cut) => cut.s * way
      const [l, m] = [p.sides[i], q.sides[i]]
      sheet(p, l.body, q, m.body, out, uOf)
      sheet(p, l.tips, q, m.tips, out, uOf)
      snow.poly([point(p.s, l.body.at(-1)), point(q.s, m.body.at(-1)), q.ridge, p.ridge], [out[0] * 0.3, 0.95, out[2] * 0.3], SNOW)
    })
  }
  for (const [cut, d] of [[cuts[0], -1], [cuts.at(-1), 1]]) {
    const out = [r[0] * d, 0, r[1] * d]
    const way = Math.sign(out[2] * n[0] - out[0] * n[1])
    const [front, back] = cut.sides
    sheet(cut, back.body, cut, front.body, out, (_, c) => c.d * way)
    snow.poly([point(cut.s, front.body.at(-1)), cut.ridge, point(cut.s, back.body.at(-1))], out, SNOW)
  }
  hedge.surface = 0
}
