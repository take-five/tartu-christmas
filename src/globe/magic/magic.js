import { Bend, withTallRoof } from './bend.js'
import { layBlanket } from './blanket.js'
import { heap } from './drifts.js'
import { growIcicles } from './icicles.js'
import { addBooth } from '../square/booth.js'
import { addGate } from '../square/gate.js'
import { BOOTHS } from '../square/plan.js'
import { addProps } from '../square/props.js'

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
    house: (ctx, base, building, build) => withTallRoof(ctx, build),
    tile(ctx, { near, tx, tz, trees }) {
      if (near) for (const { x, z, height } of trees) heap(ctx.builders.snow, [x, z], ground, 0.7 + height * 0.05, 0.22 + height * 0.012)
      enchant(ctx, { near, seed: tx * 1000 + tz })
    },
    /** The square with its market, which the page builds. `group` has lines that also hang between the houses. */
    square(ctx, group) {
      addGate(ctx, ground)
      for (const booth of BOOTHS) addBooth(ctx, booth, ground)
      addProps(ctx, ground)
      enchant(ctx, { near: true, seed: 24 })
      for (const { isLineSegments, geometry } of group.children) if (isLineSegments) bend.move(geometry.attributes.position.array)
    },
  }
}
