// node tools/streets/pack.mjs
// Checks every description in data/streets and joins them to public/streets.json, which the page loads.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { packed } from '../../src/city/facts.js'
import { problemsOf } from '../../src/city/streets/format.js'
import { loadCity } from '../fronts/houses.mjs'

const folder = new URL('../../data/streets/', import.meta.url)
/** The descriptions in data/streets: [{ file, street }]. */
export const readStreets = () => readdirSync(folder).filter((f) => f.endsWith('.json')).sort().map((file) => ({ file, street: JSON.parse(readFileSync(new URL(file, folder))) }))

if (import.meta.main) {
  const files = readStreets()
  const city = loadCity({})
  const problems = files.flatMap(({ file, street }) => problemsOf(street, city).map((problem) => `data/streets/${file}: ${problem}`))
  if (problems.length) {
    console.error(`${problems.join('\n')}\n${problems.length} problems. public/streets.json did not change.`)
    process.exitCode = 1
  } else {
    const text = JSON.stringify(files.map(({ street }) => packed(street)))
    writeFileSync(new URL('../../public/streets.json', import.meta.url), text)
    console.log(`${files.length} streets, ${(text.length / 1000).toFixed(1)} kB`)
  }
}
