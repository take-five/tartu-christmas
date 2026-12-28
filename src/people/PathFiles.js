import { CHUNK, chunkOf } from '../town/Chunk.js'
import { keyOf } from '../tiles/grid.js'
import { unpack, unpackStops } from './pathFormat.js'

/** Paths within this distance load, and those beyond the second distance are given up, in metres. */
const [LOAD, KEEP] = [330, 1000]
/** The pool needs the paths within this distance before it can fill a new place. */
const NEEDED = 170
const RETRY_MS = 5000

const distance = ([cx, cz], x, z) => Math.hypot(Math.max(cx * CHUNK - x, x - (cx + 1) * CHUNK, 0), Math.max(cz * CHUNK - z, z - (cz + 1) * CHUNK, 0))

/** Chunks along one side of the square whose paths share a file. One file for each chunk would be too many files. */
export const REGION = 3
export const regionOf = (cx, cz) => `${Math.floor(cx / REGION)}_${Math.floor(cz / REGION)}`

/** Fetches the paths around the player into a network. A part waits until the ground below it is loaded.
 * `town.fit(path)` returns the paths of a smaller world for one of the map, or none beyond its border. */
export class PathFiles {
  #files = new Map()
  /** The platforms of the bus stops of each chunk in the network. */
  platforms = new Map()

  /** `read(name)` returns the content of a file: the packed paths of its chunks by their keys. */
  constructor({ network, town, terrain, read, now = () => performance.now() }) {
    Object.assign(this, { network, town, terrain, read, now })
  }

  #around(x, z, reach) {
    const [cx, cz] = chunkOf(x, z)
    return [-1, 0, 1].flatMap((i) => [-1, 0, 1].map((k) => [cx + i, cz + k])).filter((c) => this.town.exists.has(keyOf(...c)) && distance(c, x, z) < reach)
  }

  /** Call in every frame. It adds one part at most. */
  follow(x, z) {
    for (const key of this.network.names) if (distance(key.split(',').map(Number), x, z) > KEEP) {
      this.network.remove(key)
      this.platforms.delete(key)
    }
    for (const chunk of this.#around(x, z, LOAD)) {
      const key = keyOf(...chunk)
      const file = this.#files.get(regionOf(...chunk))
      if (!file || this.now() > file.again) this.#fetch(regionOf(...chunk))
      else if (file.data && !this.network.has(key) && this.town.chunks.has(key)) {
        const paths = file.data[key]
        this.network.add(key, (paths ? unpack(paths, this.terrain) : []).flatMap(this.town.fit ?? ((path) => [path])))
        this.platforms.set(key, unpackStops(paths?.stops))
        return
      }
    }
  }

  async #fetch(name) {
    const file = {}
    this.#files.set(name, file)
    try {
      file.data = await this.read(name)
    } catch (error) {
      console.warn(`People cannot walk in a part of the city: ${error.message}`)
      file.again = this.now() + RETRY_MS
    }
  }

  /** True when all paths around a place are here, or could not be fetched. */
  isReady = (x, z) => this.#around(x, z, NEEDED).every((chunk) => this.network.has(keyOf(...chunk)) || this.#files.get(regionOf(...chunk))?.again)
}
