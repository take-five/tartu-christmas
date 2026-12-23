import { DARK_PLATE } from '../../city/facade/labels.js'
import { rgb } from '../../geo/MeshBuilder.js'
import { lettering, widthOf } from './lettering.js'
import { STREET } from './streetFont.js'

const PAINT = rgb('#e6e6e0')
const HEIGHT = 0.13

/** Plate with the name of the street, for a house that the search for sign places does not cover. */
export function streetPlate(ctx, wall, text, s, y) {
  const half = (widthOf(text, STREET) * HEIGHT) / 2 + 0.1
  ctx.paint.box(wall, s - half, s + half, y - 0.09, y + 0.22, 0, 0.03, DARK_PLATE.board)
  lettering(ctx.paint, wall, text, { s, y, height: HEIGHT, weight: 0.16, d: 0.031, depth: 0.004, colour: PAINT, font: STREET, sides: false })
}
