import { END, STAGES } from './plan.js'
import { BASE } from './sizes.js'

/** A family that has left finishes the snowman when the player is at least this far away, in metres, because it would grow at once. */
const UNSEEN = 150

/** The snowmen of this visit. They stay where a family has built them. */
export class Snowmen {
  /** { spot, time, isLeft }: the place, the seconds of work so far, and whether the family has gone. */
  sites = []

  /** The snowman at a place. The first call for a place starts a new one. */
  at(spot) {
    const known = this.find(spot)
    if (known) return known
    const site = { spot, time: 0 }
    this.sites.push(site)
    return site
  }

  /** The snowman at a place, if there is one. */
  find({ x, z }) {
    return this.sites.find(({ spot }) => Math.hypot(spot.x - x, spot.z - z) < 1)
  }

  leave(spot) {
    const site = this.find(spot)
    if (site) site.isLeft = true
  }

  update(player) {
    for (const site of this.sites) if (site.isLeft && site.time < END && Math.hypot(site.spot.x - player.x, site.spot.z - player.z) > UNSEEN) site.time = END
  }

  /** The player can not walk through a snowman. Balls that somebody rolls stop before the player instead. */
  get colliders() {
    return this.sites.filter(({ time }) => time > STAGES.baseRolled).map(({ spot: { x, z } }) => ({ x, z, r: BASE.full }))
  }

  /** No family comes to a place that has a snowman from another family. */
  isUsed(spot) {
    const site = this.find(spot)
    return Boolean(site && (site.isLeft || site.time >= END))
  }
}
