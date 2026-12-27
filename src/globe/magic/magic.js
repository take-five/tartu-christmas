import { MeshBuilder } from '../../geo/MeshBuilder.js'
import { Bend } from './bend.js'
import { layBlanket } from './blanket.js'
import { RUINS } from '../beam.js'
import { heap } from './drifts.js'
import { growIcicles } from './icicles.js'
import { addHouse } from '../house/house.js'
import { addLeaningHouse } from '../house/leaningHouse.js'
import { addTownHall } from '../house/townHall.js'
import { tileOf } from '../../tiles/grid.js'
import { addBooth } from '../square/booth.js'
import { addArch } from '../festive/arch.js'
import { BOOTHS } from '../square/plan.js'
import { addProps } from '../square/props.js'

/** Landmarks with a form of their own in the globe, by their ids on the map. */
const OWN = { 30236407: addTownHall, 30236108: addLeaningHouse }
/** Things lower than this have their snow already, and people walk on many of them. In metres. */
const LOW = 0.35
/** Nothing wider than this gets more snow close to a bridge, because people walk on it. */
const PATH = 0.7

/** What the snow globe adds to each tile and to the square. It runs once, in the worker for the tiles, so it costs nothing in a picture. */
export function magic({ decks, terrain }) {
  const { ground } = terrain
  const bend = new Bend(decks, ground)
  const most = (x, y, z, width) => {
    const h = y - ground(x, z)
    if (width > PATH && (h < 1.7 || bend.share(x, z) < 0.05)) return 0
    return h < LOW ? 0.05 : Infinity
  }

  /** Snow on everything that is in the lists now, icicles below it, and then the bend. */
  function enchant(ctx, { near, seed, fine }) {
    const { roof, snow } = ctx.builders
    const old = snow.index.length
    const lines = [...(roof?.index.length ? layBlanket(roof, snow, { near, most }) : []), ...layBlanket(snow, snow, { range: [0, old], near, most })]
    growIcicles(lines, snow, { near, ground, seed })
    bend.apply(ctx, { fine })
  }

  return {
    bend,
    enchant,
    /** `around` is what stands near the house, as from City.around(). */
    house: (ctx, options, build) => addHouse(ctx, { ...options, ground }, build),
    landmark(ctx, site, build) {
      const add = OWN[site.id]
      if (add) add(ctx, { ring: site.ring, ground: site.ground, near: !site.far, bend }, build)
      else build()
    },
    tile(ctx, { near, tx, tz, trees }) {
      // The foot of the beam lights the walls of the ruins from inside.
      if (tileOf(RUINS.x, RUINS.z).join() === `${tx},${tz}`) for (const [dx, dy, dz] of [[0, 4, 0], [14, 8, 3], [-14, 8, -3], [26, 6, 6], [-26, 6, -6]]) ctx.field.add(RUINS.x + dx, RUINS.y + dy, RUINS.z + dz, '#ffb468', 60, 24)
      if (near) for (const { x, z, height } of trees) heap(ctx.builders.snow, [x, z], ground, 0.7 + height * 0.05, 0.22 + height * 0.012)
      enchant(ctx, { near, seed: tx * 1000 + tz })
    },
    /** The square with its market, which the page builds. `group` has lines that also hang between the houses. */
    square(ctx, group) {
      // This snow has its form already, and the blanket would make it twice as thick.
      const laid = new MeshBuilder()
      addArch({ ...ctx, laid, builders: { ...ctx.builders, laid } }, ground)
      for (const booth of BOOTHS) addBooth(ctx, booth, ground)
      addProps(ctx, ground)
      enchant(ctx, { near: true, seed: 24 })
      bend.move(laid.position)
      ctx.snow.append(laid)
      for (const { isLineSegments, geometry } of group.children) if (isLineSegments) bend.move(geometry.attributes.position.array)
    },
  }
}
