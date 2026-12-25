import { addCrib } from './crib.js'
import { addGarlandPavilion } from './garlandPavilion.js'
import { addGlassHouses } from './glassHouse.js'
import { addSeatSteps } from './seatSteps.js'

/** The Christmas market of 2026, after photos taken on the spot. */
export function addMarket(ctx, ground) {
  for (const add of [addGlassHouses, addGarlandPavilion, addSeatSteps, addCrib]) add(ctx, ground)
}
