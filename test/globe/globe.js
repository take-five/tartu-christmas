import { readFileSync } from 'node:fs'
import { globeCity } from '../../src/globe/city.js'

const read = (path) => readFileSync(new URL(`../../public/${path}`, import.meta.url))
export const map = JSON.parse(read('city.json'))
let city
/** The town under the glass, with the real data. */
export function globe() {
  const heights = read('heights.bin')
  return (city ??= globeCity({ ...map, fronts: JSON.parse(read('fronts.json')), streets: JSON.parse(read('streets.json')) }, heights.buffer.slice(heights.byteOffset, heights.byteOffset + heights.byteLength)))
}
