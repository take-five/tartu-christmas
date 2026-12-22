// Finds where people can walk in the centre. Run it again after a change of the map or of a landmark.
// Usage: node tools/build-paths.mjs
import { writeFileSync } from 'node:fs'
import { cityPaths } from '../src/city/paths.js'
import { loadCity } from '../test/centre.js'

const round = (v) => Math.round(v * 100) / 100
const pieces = cityPaths(loadCity()).map(({ line, ...rest }) => ({ ...rest, line: line.map((p) => p.map(round)) }))
writeFileSync(new URL('../public/paths.json', import.meta.url), JSON.stringify(pieces))
console.log(`${pieces.length} pieces`)
