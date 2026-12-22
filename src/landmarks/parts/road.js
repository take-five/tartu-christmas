import { rgb } from '../../geo/MeshBuilder.js'
import { SNOW } from '../../city/building.js'
import { steps, sweep } from './span.js'

const ASPHALT = rgb('#5a5e67')
const SLUSH = rgb('#757b87')
const WALKED = rgb('#a3aab6')
const STONE = rgb('#8d8b86')

/** Bridge slab with a road in the middle and a raised pavement on each side. */
export function kerbedRoad(ctx, span, { walk, thickness, colour, far }) {
  const { half, height, length } = span
  const road = half - walk
  const strip = (builder, d0, d1, above, tint) => sweep(builder, span, steps(0, length, far ? 8 : 32).map((s) => [s, height(s)]), { above, d0, d1, colour: tint, caps: false })
  sweep(ctx.plaster, span, steps(0, length, far ? 8 : 32).map((s) => [s, height(s)]), { below: thickness, d0: -half, d1: half, colour })
  strip(ctx.snow, -road, road, 0.01, ASPHALT)
  // Tyres keep two tracks per lane open, and slush stays between them.
  for (const d of [-1, 0, 1]) strip(ctx.snow, d * road * 0.5 - 0.35, d * road * 0.5 + 0.35, 0.02, SLUSH)
  for (const side of [-1, 1]) {
    const band = (a, b, above, tint, builder = ctx.snow) => strip(builder, Math.min(side * a, side * b), Math.max(side * a, side * b), above, tint)
    band(road - 0.7, road, 0.09, SNOW)
    band(road, road + 0.2, 0.15, STONE, ctx.plaster)
    band(road + 0.2, half - 0.45, 0.14, WALKED)
    band(half - 0.45, half - 0.02, 0.22, SNOW)
  }
}
