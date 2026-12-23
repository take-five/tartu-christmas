import { rng } from '../random.js'
import { footing } from './parts/building.js'
import { garage } from './paju2/garage.js'
import { groundFloor } from './paju2/groundFloor.js'
import { OUTLINE } from './paju2/plan.js'
import { PAVED, plaza } from './paju2/plaza.js'
import { ring, signs } from './paju2/signs.js'
import { tower } from './paju2/tower.js'
import { whiteHouse } from './paju2/whiteHouse.js'

// The office house of 2020 by Allianss Arhitektid, with Pipedrive among its companies, and the white house at Paju 1a.
// In the map Paju 2 is one outline of 16 storeys. The 3D building model and an aerial photo show that only its
// south-west part is the tower, and that the rest is a parking deck. The windows, the glass corners and the names are from photos on
// allianss.eu and randtuulberg.ee, and from Mapillary 804874413981559 of 2022.
// Guesses: the place of each bright panel, the ground floor behind the trees, the beds and the lamps on the paving, and which windows are lit.
const [OFFICES, WHITE_HOUSE] = [7658525, 7658526]
export const ids = [OFFICES, WHITE_HOUSE]

export const keepOut = ({ id, ring: outline }) => (id === OFFICES ? [OUTLINE, ...PAVED] : outline ? [outline] : [])

export function build(ctx, site) {
  const random = rng(site.id)
  if (site.id === WHITE_HOUSE) return whiteHouse(ctx, site, random)
  const base = site.house?.base ?? site.ground(...site.ring[0]) - 0.7
  const plan = { base, foot: footing(site, OUTLINE).low - 0.4 - base, far: site.far, random, site }
  tower(ctx, plan)
  groundFloor(ctx, plan)
  signs(ctx, plan)
  ring(ctx, base)
  garage(ctx, plan)
  plaza(ctx, plan)
}
