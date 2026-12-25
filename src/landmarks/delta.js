import { rng } from '../random.js'
import { footing } from './parts/building.js'
import { blackHouse } from './delta/blackHouse.js'
import { groundFloor } from './delta/groundFloor.js'
import { GROUND } from './delta/plan.js'
import { screen } from './delta/screen.js'
import { storeys } from './delta/storeys.js'

// Delta centre of the University of Tartu at Narva mnt 18, from 2020 by Arhitekt11. Golden copper fins hang in front
// of three dark storeys, and the ground floor stands back behind columns. The outline is from OpenStreetMap, and the
// roofs are from the laser scan and the 3D building model. The rest was measured in photos that were only looked at:
// - River front and corner at the bridge: Wikimedia Commons "Tartu Ülikooli Delta keskus.jpg" of 2021, and photos of
//   Maris Tomba on aurubis.com, one of them at dusk
// - Corner at Narva mnt and street front: the same photos on aurubis.com
// Guesses: the walls to the yard, most of the black house, the exact place of each fin, which rooms are lit, and the core below the south tip.
// Narva mnt 20 beside it is a part of the centre. One of the photos shows its corner to the street: black fins above glass.
const [GOLDEN, BLACK] = [771703015, 771703016]
export const ids = [GOLDEN, BLACK]

export function build(ctx, site) {
  const options = { low: footing(site, site.id === BLACK ? site.ring : GROUND).low - 0.4, far: site.far, random: rng(site.id) }
  if (site.id === BLACK) return blackHouse(ctx, site.ring, options)
  groundFloor(ctx, options)
  storeys(ctx, options)
  screen(ctx, options)
}
