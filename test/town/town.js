import { readFileSync } from 'node:fs'
import { joinTown } from '../../src/town/wholeCity.js'
import { standingIn } from '../../src/vehicles/parked/standing.js'
import { loadCity } from '../centre.js'

export const read = (name) => JSON.parse(readFileSync(new URL(`../../public/town/${name}.json`, import.meta.url)))
export const index = read('index')

/** The centre and some chunks of the real town. */
export function loadTown(...chunks) {
  const city = joinTown(loadCity(), index)
  for (const [cx, cz] of chunks) city.town.add(cx, cz, read(`${cx}_${cz}`))
  city.litCrossings = read('traffic').plans.flatMap(({ walks = [] }) => walks.map(([x, z, , half]) => ({ x: x / 10, z: z / 10, half: half / 10 })))
  let standing = null
  city.standing = (...box) => (standing ??= standingIn(read('parked'), read('traffic').plans, city.terrain.ground))(...box)
  return city
}

/** A landmark outside the centre, with the house that it replaces. */
export function outsideSite(city, id) {
  const { module, ...site } = city.landmarks.find((l) => l.id === id)
  return { module, site: { ...site, house: city.town.houseOf(site) } }
}
