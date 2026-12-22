import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { regionOf } from '../../src/people/PathFiles.js'
import { unpack, unpackStops } from '../../src/people/pathFormat.js'

const readFile = (name) => JSON.parse(gunzipSync(readFileSync(new URL(`../../public/town/paths/${name}.json.gz`, import.meta.url))))
const files = new Map()

function contentOf(cx, cz) {
  const name = regionOf(cx, cz)
  if (!files.has(name)) files.set(name, readFile(name))
  return files.get(name)[`${cx},${cz}`]
}

/** The stored paths of one chunk. */
export function readPaths(cx, cz, terrain) {
  const paths = contentOf(cx, cz)
  return paths ? unpack(paths, terrain) : []
}

/** The stored paths of the centre. */
export const centrePaths = (terrain) => [-2, -1, 0, 1].flatMap((cx) => [-2, -1, 0].flatMap((cz) => readPaths(cx, cz, terrain)))

/** The platforms of the stops of one chunk. */
export function readPlatforms(cx, cz) {
  return unpackStops(contentOf(cx, cz)?.stops)
}
