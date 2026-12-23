import { audienceDeck, lowerRows, upperRows } from './songFestival/audience.js'
import { controlHouse } from './songFestival/controlHouse.js'
import { placeOf, spot } from './songFestival/frame.js'
import { ringDecks, walkway } from './songFestival/ring.js'
import { shell, supports } from './songFestival/shell.js'
import { stage, stageDeck } from './songFestival/stage.js'

/**
 * Tartu laululava from 1994, Laulupeo pst 25: a stage with steps for the choir below a curved roof, a raised walkway,
 * and benches on the slope around it. The parts stand in several tiles, because tiles near the player get their detail one by one.
 */
const [STAGE, ROWS, HOUSE] = [727519, 7783452, 717731]
export const ids = [STAGE, ROWS, HOUSE]

// The terrain of the town changes with its chunks, so the height must ask the site each time.
const groundOf = (site) => (x, z) => site.ground(x, z)

export function deck(site) {
  if (site.id === STAGE) return [stageDeck(placeOf), ...ringDecks(groundOf(site))]
  return site.id === ROWS ? [audienceDeck(groundOf(site))] : []
}

/** Trees and lamps of the town stay out of the stage, the walkway and the rows of benches. */
export const keepOut = ({ id }) => (id === STAGE ? [[[-36, -26], [36, -26], [62, 18], [64, 48], [50, 70], [62, 88], [42, 116], [-42, 112], [-58, 82], [-46, 62], [-62, 30], [-56, 12]].map(spot)] : [])

export function build(ctx, site) {
  if (site.id === HOUSE) return controlHouse(ctx, site)
  if (site.id === ROWS) return upperRows(ctx, site)
  stage(ctx, site.far)
  shell(ctx, site.far)
  supports(ctx, site.far)
  walkway(ctx, site)
  lowerRows(ctx, site)
}
