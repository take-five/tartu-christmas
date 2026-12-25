import { rng } from '../random.js'
import { archive, court, head, longWing, oldHouse, whiteWing, yardLamp } from './literaryMuseum/fronts.js'

// Eesti Kirjandusmuuseum, the Estonian Literary Museum, at Vanemuise 42: a pink house of about 1895 by Reinhold Guleke, a white wing with
// the entrance, a long wing, and an archive with pale panels. The outlines and roofs are from the 3D building model of the Land Board.
// The fronts were measured in photos on Wikimedia Commons by Alar Madisson (2017), Anvelt (2011) and TK1605 (2020), which were only looked at.
export const ids = [725939]

export function build(ctx, site) {
  const { ground, far } = site
  const c = {
    ctx, ground, near: !far, random: rng(site.id),
    lamp(wall, s, d, power, reach, y) {
      const [x, , z] = wall.at(s, 0, d)
      ctx.field.add(x, y, z, '#ffd9a0', power, reach)
    },
  }
  ctx.colliders.push({ ring: site.ring })
  for (const part of [oldHouse, whiteWing, head, longWing, archive, court, yardLamp]) part(c)
}
