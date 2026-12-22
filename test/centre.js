import { readFileSync } from 'node:fs'
import { City } from '../src/city/City.js'

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url))

const bare = (map) => ({ ...map, quays: [], boats: [] })

/** The real map of the centre. Without quays it has the plain ground model at the river. */
export function loadCity({ quays = true, fronts = JSON.parse(read('fronts.json')), streets = JSON.parse(read('streets.json')) } = {}) {
  const heights = read('heights.bin')
  return new City({ ...JSON.parse(read('city.json')), fronts, streets }, heights.buffer.slice(heights.byteOffset, heights.byteOffset + heights.byteLength), quays ? undefined : bare)
}
