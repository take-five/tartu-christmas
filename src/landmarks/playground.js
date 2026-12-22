import * as play from './playEquipment.js'

export const ids = [234992445]

// Positions come from the aerial photo of the Estonian Land Board from 2024, which shows the same
// equipment as the photo from the path. A later aerial photo shows a new playground here.
const PLAN = [
  ['balanceLog', -314.3, -78.2, 0.45],
  ['orangePanel', -311.6, -81, 2.71],
  ['noughtsAndCrosses', -308.8, -79.1, 1.3],
  ['smallSlide', -305.1, -81.9, 1.32],
  ['redSlide', -300.3, -80.1, 1.88],
  ['springRider', -311.4, -72.8, 2],
  ['yellowBug', -302.8, -71.2, 2.02],
  ['basketSwing', -292.7, -85.4, 0.05],
  ['seatSwing', -288.1, -72.9, 2.19],
  ['merryGoRound', -303.1, -64.7, 0],
  ['yellowSwing', -308.5, -61, -0.24],
  ['yellowBench', -314.35, -73.5, 1.18],
  ['yellowBench', -313.2, -71.2, 1.02],
  ['yellowBench', -310.9, -68.3, 0.88],
  ['yellowBench', -289.8, -68.3, -2.32],
  ['globeLamp', -301.4, -54.3, 0.4],
  ['globeLamp', -282.7, -72, 0.05],
  ['globeLamp', -289.4, -91, 0.4],
]

/** Children's playground on Toome hill. */
export function build(ctx, site) {
  play.sandbox(play.spot(ctx, site, -307.8, -73.4, 1.235), 3, 1.95)
  for (const [name, x, z, angle] of PLAN) play[name](play.spot(ctx, site, x, z, angle))
}
