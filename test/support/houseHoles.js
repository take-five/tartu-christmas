import { addBuilding } from '../../src/city/building.js'
import { createContext } from '../../src/tiles/buildTile.js'
import { loadCity } from '../centre.js'
import { LIMIT, holesOf, worst } from './holes.js'

/** The houses of the centre with a hole. `part` of `parts` is a share of the houses, because all of them take long and node runs only files at the same time. */
export function openHouses({ near, part, parts }) {
  const city = loadCity()
  return city.buildings.filter((_, i) => i % parts === part).flatMap((b) => {
    const ctx = createContext()
    addBuilding(ctx, b, { ...city.around(b.ring), near })
    const size = worst(holesOf(ctx.builders))
    return size > LIMIT ? [`${b.id}: ${size.toFixed(1)} m²`] : []
  })
}
