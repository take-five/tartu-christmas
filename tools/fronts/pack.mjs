// node tools/fronts/pack.mjs
// Checks every description in data/fronts and joins them to public/fronts.json, which the page loads.
import { writeFileSync } from 'node:fs'
import { packed } from '../../src/city/facts.js'
import { problemsOf } from '../../src/city/fronts/format.js'
import { loadCity, measureHouse, readFronts } from './houses.mjs'

const city = loadCity()
const files = readFronts()
let bad = 0
for (const { file, front } of files) {
  const problems = problemsOf(front, measureHouse(city, front.id, front))
  if (file !== `${front.id}.json`) problems.push(`the file must have the name ${front.id}.json`)
  for (const problem of problems) console.error(`data/fronts/${file}: ${problem}`)
  bad += problems.length
}
if (bad) {
  console.error(`${bad} problems. public/fronts.json did not change.`)
  process.exitCode = 1
} else {
  const text = JSON.stringify(Object.fromEntries(files.map(({ front }) => [front.id, packed(front)])))
  // The names of all signs must fit on the text sheet.
  loadCity(JSON.parse(text))
  writeFileSync(new URL('../../public/fronts.json', import.meta.url), text)
  console.log(`${files.length} houses, ${(text.length / 1000).toFixed(1)} kB`)
}
