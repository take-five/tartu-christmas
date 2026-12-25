import { rng } from '../random.js'
import { globe, halfDome, wholeDome } from './ahhaa/domes.js'
import { carPark, entrance, promenade, sides, square } from './ahhaa/fronts.js'
import { things } from './ahhaa/square.js'

/**
 * AHHAA science centre from 2011, Sadama 1. Its outline, domes and heights are from the 3D building model and the laser scan.
 * The fronts and the things on the square are from photos. The strength and the colour of the lamps are a guess.
 */
export const ids = [6244524]

export const keepOut = (site) => [site.ring, [[698.7, 442.8], [700.8, 442.2], [708.8, 440.6], [715.4, 447.8], [706.5, 455.4]], [[646, 352], [690, 352], [690, 362], [668, 392], [660, 402], [645, 386]], [[728, 398], [739, 396], [739, 408], [728, 407]]]

export function build(ctx, site) {
  const { far } = site
  const own = (k) => rng(site.id + k)
  sides(ctx, own(1), far)
  square(ctx, own(2), far)
  entrance(ctx, own(3), far)
  promenade(ctx, own(4), far)
  carPark(ctx, far)
  wholeDome(ctx, far)
  halfDome(ctx, far)
  globe(ctx, far)
  things(ctx, site)
}
