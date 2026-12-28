import { MeshBuilder } from '../../geo/MeshBuilder.js'
import { Bend } from './bend.js'
import { layBlanket } from './blanket.js'
import { heap } from './drifts.js'
import { growIcicles } from './icicles.js'
import { addHouse } from '../house/house.js'
import { addLeaningHouse } from '../house/leaningHouse.js'
import { addTownHall } from '../house/townHall.js'
import { addMugs, lightBooth } from '../square/booth.js'
import { addArch } from '../festive/arch.js'
import { COCOA } from '../festive/streets.js'
import { sortBlocks } from '../blocks.js'
import { addEvent } from '../festive/event.js'
import { KAARSILD, dressBridge } from '../festive/bridge.js'
import { addRopePost } from '../festive/ropePost.js'
import { tileOf } from '../../tiles/grid.js'
import { BOOTHS } from '../square/plan.js'
import { addProps } from '../square/props.js'

/** Landmarks with a form of their own in the globe, by their ids on the map. */
const OWN = { 30236407: addTownHall, 30236108: addLeaningHouse }
/** The shapes that people know best stay almost straight. The Leaning House has a lean of its own. Ids on the map: the town hall, Jaani kirik and the Leaning House. */
const CALM = { 30236407: 0.3, 30232915: 0.3, 30236108: 0 }
/** Things lower than this have their snow already, and people walk on many of them. In metres. */
const LOW = 0.35
/** Nothing wider than this gets more snow close to a bridge, because people walk on it. */
const PATH = 0.7

/** The thick snow lies on roofs that have a shadow already, and garlands, railings and benches are small. Their shadows cost 1.3 million triangles each time the map is drawn. */
export const QUIET = ['snow', 'fabric', 'metal', 'wood']

/** What the snow globe adds to each tile and to the square. It runs once, in the worker for the tiles, so it costs nothing in a picture. */
export function magic({ decks, terrain, landmarks }) {
  const { ground } = terrain
  const bend = new Bend(decks, ground, landmarks.filter(({ id }) => id in CALM).map(({ id, ring }) => ({ ring, share: CALM[id] })))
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
    quiet: QUIET,
    enchant,
    /** `around` is what stands near the house, as from City.around(). */
    house: (ctx, options, build) => addHouse(ctx, { ...options, ground }, build),
    landmark(ctx, site, build) {
      const add = OWN[site.id]
      if (add) add(ctx, { ring: site.ring, ground: site.ground, near: !site.far, bend }, build)
      else build()
      if (site.id === KAARSILD) dressBridge(ctx, site, !site.far)
    },
    /** The page draws only the blocks in view, see BoxCulling.js. A statue at the end of a mesh stays there. */
    sort(parts, figures) {
      for (const [name, part] of Object.entries(parts)) if (name !== 'pane') part.blocks = sortBlocks(part.arrays, Math.min(part.arrays.index.length, ...figures.flatMap(({ spans }) => (spans[name] ? [spans[name][0]] : []))))
    },
    tile(ctx, { near, tx, tz, trees }) {
      if (near) for (const { x, z, height } of trees) heap(ctx.builders.snow, [x, z], ground, 0.7 + height * 0.05, 0.22 + height * 0.012)
      // The booth in Küütri street gets its snow with the houses.
      if (tileOf(...COCOA.at).join() === [tx, tz].join()) {
        lightBooth(ctx, COCOA, ground)
        addMugs(ctx, COCOA, ground)
      }
      enchant(ctx, { near, seed: tx * 1000 + tz })
      addEvent(ctx, { near, tx, tz, terrain, trees })
    },
    /** The square with its market, which the page builds. `group` has lines that also hang between the houses. */
    square(ctx, group) {
      // This snow has its form already, and the blanket would make it twice as thick.
      const laid = new MeshBuilder()
      addArch({ ...ctx, laid, builders: { ...ctx.builders, laid } }, ground)
      for (const booth of BOOTHS) lightBooth(ctx, booth, ground)
      addProps(ctx, ground)
      enchant(ctx, { near: true, seed: 24 })
      bend.move(laid.position)
      ctx.snow.append(laid)
      addRopePost({ ...ctx, laid: ctx.snow }, ground)
      for (const { isLineSegments, geometry } of group.children) if (isLineSegments) bend.move(geometry.attributes.position.array)
    },
  }
}
