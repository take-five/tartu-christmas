import { rgb } from '../../geo/MeshBuilder.js'
import { SURFACE, surfaceValue } from '../wallSurfaces.js'
import { chance } from './chance.js'

const SNOW = rgb('#c9d2e0')
const HALF = 0.025
const [POST, GATE_POST] = [0.06, 0.09]
/** A post stands on both sides of the boards, and the rails are on the back. */
const RAIL = 0.05
const CAP = 0.06

/**
 * One panel of a closed fence of boards. The boards are the picture of a wall surface, because the picture becomes even
 * with the distance, and thin boards of their own would flicker. `planks` lie flat, and `boards` stand.
 */
export function boardPanel(ctx, { frame, a, b, drop }, { tall, material, colour, gate }, near) {
  const paint = rgb(colour)
  const [x, , z] = frame.at(a, 0)
  const shade = 0.88 + chance(x, z) * 0.24
  const tone = paint.map((c) => c * shade)
  const { plaster, snow } = ctx
  const { n } = frame
  plaster.surface = surfaceValue(material === 'planks' ? SURFACE.boards : SURFACE.uprightBoards, chance(x, z, 1))
  if (!near) {
    for (const side of [1, -1]) plaster.poly([[a, -drop], [b, -drop], [b, tall], [a, tall]].map(([s, y]) => frame.at(s, y, side * HALF)), [n[0] * side, 0, n[1] * side], tone)
    plaster.surface = 0
    snow.poly([[a, -HALF], [b, -HALF], [b, HALF], [a, HALF]].map(([s, d]) => frame.at(s, tall + CAP, d)), [0, 1, 0], SNOW)
    return
  }
  // A gate hangs a little above the ground.
  plaster.box(frame, a, b, gate ? 0.06 : -drop, tall, -HALF, HALF, tone, { back: true, bottom: false })
  for (const y of [0.3, tall - 0.35]) plaster.box(frame, a, b, y, y + 0.09, -HALF - RAIL, -HALF, tone)
  for (const s of gate ? [a, b] : [a]) {
    const [half, top] = gate ? [GATE_POST, tall + 0.12] : [POST, tall - 0.05]
    plaster.box(frame, s - half, s + half, -drop, top, -half - 0.01, half + 0.01, tone.map((c) => c * 0.85), { back: true, bottom: false })
    if (gate) snow.box(frame, s - half, s + half, top, top + CAP, -half - 0.02, half + 0.02, SNOW, { back: true, bottom: false })
  }
  // A wide gate has two leaves.
  if (gate && b - a > 2) for (const side of [1, -1]) plaster.poly([[-0.012, 0.06], [0.012, 0.06], [0.012, tall], [-0.012, tall]].map(([s, y]) => frame.at((a + b) / 2 + s, y, side * (HALF + 0.004))), [n[0] * side, 0, n[1] * side], tone.map((c) => c * 0.25))
  plaster.surface = 0
  snow.box(frame, a, b, tall, tall + CAP, -HALF - 0.02, HALF + 0.02, SNOW, { back: true, bottom: false })
}
