import { rng } from '../random.js'
import { SURFACE, surfaceValue } from '../city/wallSurfaces.js'
import { field } from './tammeStadium/field.js'
import { lowerRooms, pressBox, roof, stairHouse, stairs } from './tammeStadium/houses.js'
import { DECK_RING, W, heightOn, rect } from './tammeStadium/plan.js'
import { lowerSeats, upperSeats } from './tammeStadium/seats.js'

// Tamme stadium, Tamme pst 1, the home of the football club Tammeka. The stand is from 2011. The outline and the height of the roof
// are from the 3D building model of the Land Board. The rest was measured in photos on Wikimedia Commons ("Tamme staadion 2024.jpg",
// "Tammelinn, Tartu Tamme staadion.JPG", 2016, and those of 2013) and of the street on Mapillary, which were only looked at.
export const ids = [6500161]

/** The player walks up the aisles to the level place behind the seats, and from there to the street. */
export const deck = (site) => ({ ring: DECK_RING, height: heightOn((x, z) => site.ground(x, z)) })

export const keepOut = () => [rect(-3, 98, 3, -24)]

export function build(ctx, site) {
  const { ground, far } = site
  const c = {
    ctx, ground, far, near: !far, random: rng(site.id),
    lamp(s, d, power, reach, y) {
      const [x, , z] = W.at(s, 0, d)
      ctx.field.add(x, y, z, '#ffe2b0', power, reach)
    },
  }
  ctx.plaster.surface = surfaceValue(SURFACE.plaster, 0.2)
  for (const part of [lowerSeats, upperSeats, lowerRooms, pressBox, stairHouse, stairs, roof]) part(c)
  ctx.plaster.surface = 0
  field(c)
}
