import { Walker } from '../player/Walker.js'
import { BORDER, COLLIDERS, groundAt } from './layout.js'

/** What the Walker asks a city. The globe has no water and no houses with rooms. */
const LAND = {
  area: [],
  terrain: { level: -1, walk: groundAt, bed: groundAt, water: () => false },
  buildingLookup: { at: () => [] },
}

/** The visitor of the globe. Walks like in the city, but does not fly, and the glass stops them. */
export class Figurine extends Walker {
  constructor(camera, element) {
    // Indoors the Walker does not take off, so Space is free for the shake.
    super(camera, element, { city: LAND, isOpen: () => true, isIndoors: () => true, collidersAround: () => COLLIDERS })
  }

  /** The city slows people down before its edge. Here the edge is a wall. */
  nearEdge(dx, dz) {
    if (Math.hypot(this.x + dx, this.z + dz) >= BORDER) this.atEdge = true
    return 1
  }

  pushed(x, z) {
    const [px, pz] = super.pushed(x, z)
    const r = Math.hypot(px, pz)
    return r > BORDER ? [(px / r) * BORDER, (pz / r) * BORDER] : [px, pz]
  }
}
