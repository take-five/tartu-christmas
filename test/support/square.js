import { addMarket } from '../../src/square/market/market.js'
import { addFountain, addLanterns } from '../../src/square/props.js'
import { addRink, rinkLevel } from '../../src/square/rink.js'
import { trimTree } from '../../src/square/tree.js'
import { createContext } from '../../src/tiles/buildTile.js'

/** The obstacles and the vendors of the square: { colliders, vendors, ice }. */
export function squareColliders({ obstacles, terrain: { ground } }) {
  const ctx = createContext()
  addFountain(ctx, ground)
  addRink(ctx, { add() {} }, null, ground)
  for (const add of [addMarket, addLanterns, trimTree]) add(ctx, ground)
  return { colliders: [...ctx.colliders, ...obstacles], vendors: ctx.vendors, ice: rinkLevel(ground) }
}
