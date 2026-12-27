import { existsSync, readFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { LightField } from '../../../src/light/LightField.js'
import { loadFolk } from '../../../src/globe/felt/loadFolk.js'
import { readPerson } from '../../support/people.js'

/** All figures of the snow globe, sewn from the real files. `asked` lists the files that were read. */
export async function felt() {
  const asked = []
  const fetched = globalThis.fetch
  globalThis.fetch = async (path) => {
    if (path.startsWith('./globe/')) {
      const file = new URL(`../../../public/${path}`, import.meta.url)
      return existsSync(file) ? new Response(readFileSync(file)) : new Response('', { status: 404 })
    }
    const name = path.replace('./people/', '')
    asked.push(name)
    return new Response(name.endsWith('.json') ? readFileSync(new URL(`../../../public/people/${name}`, import.meta.url)) : gzipSync(readPerson(name), { level: 1 }))
  }
  try {
    const { characters, arrivals } = await loadFolk(new LightField())
    for await (const character of arrivals) void character
    return { characters, asked }
  } finally {
    globalThis.fetch = fetched
  }
}
