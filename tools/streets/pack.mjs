// node tools/streets/pack.mjs
// Checks every description in data/streets and joins them to public/streets.json, which the page loads.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { packed } from '../../src/city/facts.js'
import { problemsOf } from '../../src/city/streets/format.js'
import { chunkOf } from '../../src/town/Chunk.js'
import { loadCity } from '../fronts/houses.mjs'

const folder = new URL('../../data/streets/', import.meta.url)
/** The descriptions in data/streets: [{ file, street }]. */
export const readStreets = () => readdirSync(folder).filter((f) => f.endsWith('.json')).sort().map((file) => ({ file, street: JSON.parse(readFileSync(new URL(file, folder))) }))

/** All places [x, z] in a description. */
const placesOf = (value) => {
  if (!value || typeof value !== 'object') return []
  if (Array.isArray(value) && value.length === 2 && value.every(Number.isFinite)) return [value]
  return Object.values(value).flatMap(placesOf)
}

/** Loads the parts of the town around a street, because the checks need its houses. `city` comes from `joinTown`. */
export function loadAround({ town }, street) {
  const near = placesOf(street).flatMap(([x, z]) => [-3, 3].flatMap((dx) => [-3, 3].map((dz) => chunkOf(x + dx, z + dz).join())))
  for (const key of new Set(near)) {
    if (!town.exists.has(key) || town.chunks.has(key)) continue
    town.add(...key.split(',').map(Number), JSON.parse(readFileSync(new URL(`../../public/town/${key.replace(',', '_')}.json`, import.meta.url))))
  }
}

if (import.meta.main) {
  const files = readStreets()
  const city = loadCity({})
  const problems = files.flatMap(({ file, street }) => {
    loadAround(city, street)
    return problemsOf(street, city).map((problem) => `data/streets/${file}: ${problem}`)
  })
  if (problems.length) {
    console.error(`${problems.join('\n')}\n${problems.length} problems. public/streets.json did not change.`)
    process.exitCode = 1
  } else {
    const text = JSON.stringify(files.map(({ street }) => packed(street)))
    writeFileSync(new URL('../../public/streets.json', import.meta.url), text)
    console.log(`${files.length} streets, ${(text.length / 1000).toFixed(1)} kB`)
  }
}
