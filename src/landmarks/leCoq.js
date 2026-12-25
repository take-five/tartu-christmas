import { rng } from '../random.js'
import { gate, gateHouse } from './leCoq/gate.js'
import { BOX, BREWHOUSE, GATE, MALT, TOWER } from './leCoq/plan.js'
import { tower } from './leCoq/tower.js'
import { brewHouse, maltHouse, store } from './leCoq/works.js'

// The A. Le Coq brewery, Laulupeo pst 15, with the malt tower of 1898, where the beer museum is. The outlines and heights are from
// the 3D building model of the Land Board. The fronts were measured in photos of Visit Estonia and Visit Tartu ("A. Le Coq Beer
// Museum") and of ERIH, which were only looked at. The other halls of the works stay as the map has them.
export const ids = [TOWER, GATE, MALT, BREWHOUSE, BOX]

const PARTS = { [TOWER]: [tower], [GATE]: [gateHouse, gate], [MALT]: [maltHouse], [BREWHOUSE]: [brewHouse], [BOX]: [store] }

/** The drive to the gate. The survey has a spruce in it, and the photos show only trees without leaves behind the flags. */
export const keepOut = ({ id }) => (id === GATE ? [[[-890, -567], [-884, -562], [-872, -580], [-872, -597], [-879, -597]]] : [])

export function build(ctx, site) {
  const { ground, far } = site
  const c = {
    ctx, ground, far, near: !far, random: rng(site.id),
    lamp(wall, s, d, power, reach, y) {
      const [x, , z] = wall.at(s, 0, d)
      ctx.field.add(x, y, z, '#ffd9a0', power, reach)
    },
  }
  for (const part of PARTS[site.id]) part(c)
}
