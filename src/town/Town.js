import { lastOf } from '../lastOf.js'
import { keyOf } from '../tiles/grid.js'
import { CHUNK, Chunk, chunkOf } from './Chunk.js'
import { sampler, unpack } from './heights.js'

/** The city outside the detailed centre: a rough relief of everything, and the chunks that are loaded. */
export class Town {
  chunks = new Map()

  /** `plots` are the places of landmarks, from outsideLandmarks.js. */
  constructor({ area, chunks, coarse: { x0, z0, nx, nz, heights } }, plots) {
    this.area = area
    this.plots = plots
    this.exists = new Set(chunks.map(([cx, cz]) => keyOf(cx, cz)))
    this.coarse = sampler(unpack(heights, nx, nz), x0, z0, 64, nx, nz)
  }

  add(cx, cz, data) {
    return lastOf(this.adding(cx, cz, data))
  }

  /** The same in small steps. The town has the chunk after the last one. */
  *adding(cx, cz, data) {
    const chunk = new Chunk(cx, cz)
    yield* chunk.filling(data, this.plots)
    this.chunks.set(chunk.key, chunk)
    this.last = null
    return chunk
  }

  drop(key) {
    this.chunks.delete(key)
    this.last = null
  }

  /** The loaded chunk at a place. Most calls ask for the same chunk as the call before. */
  at(x, z) {
    const { last } = this
    if (last && x >= last.x0 && x < last.x0 + CHUNK && z >= last.z0 && z < last.z0 + CHUNK) return last.chunk
    const [cx, cz] = chunkOf(x, z)
    this.last = { x0: cx * CHUNK, z0: cz * CHUNK, chunk: this.chunks.get(keyOf(cx, cz)) }
    return this.last.chunk
  }

  /** The measured shape of a house that a landmark replaces. */
  houseOf({ id, ring: [[x, z]] }) {
    return this.at(x, z)?.houses.find((h) => h.id === id)
  }

  /** The rough relief is used until the chunk is loaded. */
  bed(x, z) {
    return (this.at(x, z)?.bed ?? this.coarse)(x, z)
  }
}
