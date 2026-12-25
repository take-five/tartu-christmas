import { rgb } from '../../geo/MeshBuilder.js'
import { bar } from './frames.js'
import { COVER } from './surfaces.js'

const [STEEL, RAIL, SKIRT, YELLOW] = ['#b9bbbb', '#151413', '#8b8d8e', '#c9a227'].map(rgb)
/** The lower side and the outer sides. */
const BODY = '#b9bbbb'
/** Half of the steps, the distance between the middles of both lanes, and the flat part at each end, in metres. */
const [HALF, FLAT] = [0.5, 1.2]
const LANES = 1.5
/** The space that a person needs below an escalator, and from its steps to its lower side. */
const [HEAD, THICK] = [2.3, 0.75]

/** The line of the steps as [metres from the foot, height]. */
export const lineOf = ({ run, rise }) => [[0, 0], [FLAT, 0], [run - FLAT, rise], [run, rise]]

/** The height of the steps at `d` metres from the foot. */
export const heightAt = ({ run, rise }, d) => rise * Math.max(0, Math.min(1, (d - FLAT) / (run - 2 * FLAT)))

/** The metres from the foot where a person can walk below the escalator. */
export const clearFrom = ({ run, rise }) => FLAT + ((HEAD + THICK) / rise) * (run - 2 * FLAT)

export const HALF_WIDTH = LANES / 2 + HALF + 0.2

/** Two lanes, one up and one down, with glass sides. `f` stands at the foot and looks along the way up. `body` is the colour of the lower side. */
export function drawEscalator({ solid, glass }, f, escalator, body = BODY) {
  const line = lineOf(escalator)
  for (const [middle, cover] of [[-LANES / 2, COVER.stepsUp], [LANES / 2, COVER.stepsDown]]) {
    solid.surface = cover
    bar(solid, f, middle - HALF, middle + HALF, line, 0.02, 0.02, rgb('#7d8082'), { along: true })
    solid.surface = COVER.plain
    for (const side of [-1, 1]) {
      const s = middle + side * (HALF + 0.03)
      bar(solid, f, s - 0.03, s + 0.03, line, 0.02, 0.028, YELLOW)
      const t = middle + side * (HALF + 0.12)
      bar(solid, f, t - 0.07, t + 0.07, line, -0.3, 0.16, SKIRT)
      bar(glass, f, t, t, line, 0.16, 0.9, [1, 1, 1])
      bar(solid, f, t - 0.045, t + 0.045, [[-0.25, 0.86], ...line.map(([d, y]) => [d, y + 0.9]), [escalator.run + 0.25, escalator.rise + 0.86]], 0, 0.07, RAIL)
      bar(solid, f, t - 0.012, t + 0.012, line, 0.84, 0.9, STEEL)
    }
  }
  bar(solid, f, -HALF_WIDTH, HALF_WIDTH, line, -THICK, -0.25, rgb(body))
  for (const [d0, d1, y] of [[-0.5, 0, 0], [escalator.run, escalator.run + 0.5, escalator.rise]]) solid.box(f, -HALF_WIDTH, HALF_WIDTH, y - 0.02, y + 0.012, d0, d1, SKIRT, { back: true })
}
