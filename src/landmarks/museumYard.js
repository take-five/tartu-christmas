import { rgb, wallFrame } from '../geo/MeshBuilder.js'
import { SNOW } from '../city/building.js'
import { face } from './parts/building.js'
import { railing } from './parts/railing.js'

// White wall with a gate between Kivi street and the yard of the city museum (Tartu Linnamuuseum). It continues the
// line of the house, as an aerial photo of 2024 and a photo of 2007 show it. The map has no wall there.
// The number is free. The heights are guesses from the windows of the house.
export const ids = [30233487]
const LENGTH = 24
const [START, ALONG] = [[371.25, -229.93], [0.7327, -0.6806]]
/** The way into the yard goes through here. */
const GATE = [1.7, 6.6]
const [WALL, PILLAR, HALF] = [1.75, 2.25, 0.24]

const WHITE = rgb('#dcdad6')
const PANEL = rgb('#c9c5c1')
const STONE = rgb('#8d8f90')
const IRON = rgb('#1d1e20')

export function build(ctx, { far, ground }) {
  const street = wallFrame(START, ALONG, [ALONG[1], -ALONG[0]])
  const yard = wallFrame(START, ALONG, [-ALONG[1], ALONG[0]])
  const footAt = (s) => {
    const [x, , z] = street.at(s, 0)
    return ground(x, z)
  }
  const block = (s0, s1) => {
    const [from, to] = [s0, s1].map((s) => [street.at(s, 0)[0], street.at(s, 0)[2]])
    ctx.colliders.push({ from, to, r: 0.25 })
  }
  const pillar = (s) => {
    const y = footAt(s)
    ctx.plaster.box(street, s - HALF, s + HALF, y - 0.4, y + PILLAR, -HALF, HALF, WHITE, { back: true })
    ctx.plaster.box(street, s - HALF - 0.08, s + HALF + 0.08, y + PILLAR, y + PILLAR + 0.14, -HALF - 0.08, HALF + 0.08, WHITE, { back: true })
    ctx.snow.box(street, s - HALF - 0.04, s + HALF + 0.04, y + PILLAR + 0.14, y + PILLAR + 0.24, -HALF - 0.04, HALF + 0.04, SNOW, { back: true })
  }
  const stretch = (s0, s1) => {
    const [low, y] = [Math.min(footAt(s0), footAt(s1)) - 0.4, Math.max(footAt(s0), footAt(s1))]
    ctx.plaster.box(street, s0, s1, low, y + WALL, -0.14, 0.14, WHITE, { back: true })
    ctx.snow.box(street, s0, s1, y + WALL, y + WALL + 0.08, -0.17, 0.17, SNOW, { back: true })
    if (far) return
    for (const side of [street, yard]) {
      ctx.plaster.box(side, s0, s1, low, y + 0.3, 0.14, 0.19, STONE)
      if (s1 - s0 > 1.5) face(ctx.plaster, side, s0 + 0.55, s1 - 0.55, y + 0.55, y + WALL - 0.25, PANEL, 0.15)
    }
  }

  stretch(0, GATE[0])
  block(0, GATE[0])
  const count = 5
  const w = (LENGTH - GATE[1]) / count
  for (let k = 0; k < count; k++) stretch(GATE[1] + k * w, GATE[1] + (k + 1) * w)
  block(GATE[1], LENGTH)
  pillar(GATE[0])
  for (let k = 0; k <= count; k++) pillar(GATE[1] + k * w)

  // Both leaves of the gate stand open towards the yard.
  for (const [s, way] of [[GATE[0] + 0.3, 1], [GATE[1] - 0.3, -1]]) {
    const [x, , z] = street.at(s, 0, -0.2)
    const leaf = wallFrame([x, z], [-street.n[0], -street.n[1]], [ALONG[0] * way, ALONG[1] * way])
    const y = footAt(s) + 0.05
    railing(ctx, leaf, { s0: 0, s1: 2.1, d: 0, height: () => y, rails: [[0.1, 0.04], [1.7, 0.04]], bars: 0.14, posts: 2.1, post: 0.03, top: 1.7, colour: IRON, far })
    const end = leaf.at(2.1, 0, 0)
    ctx.colliders.push({ from: [x, z], to: [end[0], end[2]], r: 0.08 })
  }
}
