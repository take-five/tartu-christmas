import { readFileSync } from 'node:fs'
import { City } from '../src/city/City.js'

const read = (path) => readFileSync(new URL(`../public/${path}`, import.meta.url))

/** The real map of the centre. */
export function loadCity() {
  const heights = read('heights.bin')
  return new City(JSON.parse(read('city.json')), heights.buffer.slice(heights.byteOffset, heights.byteOffset + heights.byteLength))
}
