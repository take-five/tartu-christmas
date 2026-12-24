import { END } from './plan.js'

/** The snowmen of this visit. They stay where a family has built them. */
export class Snowmen {
  /** { spot, time }: the place and the seconds of work so far. */
  sites = []

  /** The snowman at a place. The first call for a place starts a new one. */
  at(spot) {
    const known = this.#find(spot)
    if (known) return known
    const site = { spot, time: 0 }
    this.sites.push(site)
    return site
  }

  #find({ x, z }) {
    return this.sites.find(({ spot }) => Math.hypot(spot.x - x, spot.z - z) < 1)
  }

  finish(spot) {
    const site = this.#find(spot)
    if (site) site.time = Math.max(site.time, END)
  }

  /** No family comes to a place that has a snowman from another family. */
  isUsed(spot) {
    return (this.#find(spot)?.time ?? 0) >= END
  }
}
