import { house } from './aparaaditehas/house.js'
import { spot } from './aparaaditehas/plan.js'
import { yard } from './aparaaditehas/yard.js'

/**
 * Aparaaditehas, Kastani 42: an old factory, now with studios, shops
 * and cafés around a yard. The sizes are from the 3D building model, and the walls and the yard are from photos.
 */
export const ids = [716835]

/** The yard has garlands of its own, and no tree or street lamp of the town. */
export const keepOut = () => [[[-3, -12], [108, -12], [108, 57], [-3, 57]].map(spot)]

export function build(ctx, site) {
  house(ctx, site.id, site.far)
  yard(ctx, site)
}
