import { boxOf } from '../geo/Lookup.js'
import { inside } from '../geo/polygon.js'

const within = (ring) => {
  const [x0, x1, z0, z1] = boxOf(ring)
  return (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 && inside(ring, x, z)
}

/**
 * What the landmarks outside the detailed map change in the town: the houses that they replace, places without
 * trees and lamps, and decks to walk on. `lampsKnown` tells where data/streets has every lamp. The ground of the town arrives in parts, so a `deck` out here,
 * which can also be a list of decks, must not ask for it before someone calls its `height`.
 */
export function outsideLandmarks({ landmarks, replaced, streets }) {
  const sites = landmarks.filter((l) => l.outside)
  // Decks and the landmarks themselves read the ground from the site, which `standOn` sets.
  const decks = sites.flatMap((site) => site.module.deck?.(site) ?? []).map(({ ring, height }) => ({ covers: within(ring), height }))
  // The ground of the centre goes further than its trees, and the trees between the two limits are from the town.
  const plots = landmarks.flatMap((site) => site.module.keepOut?.(site) ?? []).map((plot) => within(plot.ring ?? plot))
  const known = streets.flatMap((s) => (s.lampsKnown ?? []).map(({ ring }) => within(ring)))
  return {
    replaced,
    lampsKnown: (x, z) => known.some((covers) => covers(x, z)),
    decks,
    covers: (x, z) => plots.some((covers) => covers(x, z)),
    standOn: (terrain) => sites.forEach((site) => Object.assign(site, { ground: terrain.ground, terrain })),
  }
}
