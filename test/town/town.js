import { readFileSync } from 'node:fs'
import { joinTown } from '../../src/town/wholeCity.js'
import { loadCity } from '../centre.js'

export const read = (name) => JSON.parse(readFileSync(new URL(`../../public/town/${name}.json`, import.meta.url)))
export const index = read('index')

/** The centre and some chunks of the real town. */
export function loadTown(...chunks) {
  const city = joinTown(loadCity(), index)
  for (const [cx, cz] of chunks) city.town.add(cx, cz, read(`${cx}_${cz}`))
  return city
}
