import { FARTHEST, TILE, keyOf } from '../tiles/grid.js'
import { SLOPE_REACH } from '../city/groundMesh.js'
import { inSteps, pause } from '../render/loading.js'
import { CHUNK, chunkOf } from './Chunk.js'

/** Chunks within this distance of the player load. It is the corner of the farthest tile, because a tile waits for all its chunks. */
const AHEAD = Math.ceil(Math.hypot(FARTHEST, FARTHEST))
/** Chunks beyond this distance are given up, so a trip through the city does not fill the memory. */
const KEEP = 1900
const AT_ONCE = 3
const RETRY_MS = 4000
/** Milliseconds of work on a chunk in one frame. */
const STEP_MS = 1

/** Distance from a point to the square of a chunk. */
const distance = (cx, cz, x, z) => Math.hypot(Math.max(cx * CHUNK - x, x - (cx + 1) * CHUNK, 0), Math.max(cz * CHUNK - z, z - (cz + 1) * CHUNK, 0))

/**
 * Fetches the chunks near the player. The page and the worker each keep their own copy, because both need heights and
 * outlines. `fetchText(name)` returns the text of a file, and `post` sends a message to the worker.
 */
export class ChunkLoader {
  waiting = new Set()
  failed = new Map()

  constructor({ town, fetchText, post, onChange = () => {}, now = () => performance.now() }) {
    Object.assign(this, { town, fetchText, post, onChange, now })
  }

  keyAt(x, z) {
    return keyOf(...chunkOf(x, z))
  }

  /**
   * True when the tile that begins at x, z can be built: each chunk that it touches is here, does not exist, or could
   * not be fetched. The points on the border of a tile can belong to the next chunk, and slopes look a little further.
   */
  ready(x, z) {
    const ends = (v) => [v - SLOPE_REACH, v + TILE + SLOPE_REACH]
    return ends(x).every((x) => ends(z).every((z) => {
      const key = this.keyAt(x, z)
      return !this.town.exists.has(key) || this.town.chunks.has(key) || this.failed.has(key)
    }))
  }

  /** Call when the player moves. */
  follow(x, z) {
    for (const [key, chunk] of this.town.chunks) if (distance(chunk.cx, chunk.cz, x, z) > KEEP) {
      this.town.drop(key)
      this.post({ drop: key })
    }
    this.expect(x, z)
  }

  /** Fetches the chunks of a place where the player will be soon, and keeps all others. */
  expect(x, z) {
    const [cx, cz] = chunkOf(x, z)
    this.wanted = []
    for (let i = cx - 2; i <= cx + 2; i++) for (let k = cz - 2; k <= cz + 2; k++) {
      const away = distance(i, k, x, z)
      if (away <= AHEAD && this.town.exists.has(keyOf(i, k))) this.wanted.push({ cx: i, cz: k, key: keyOf(i, k), away })
    }
    this.wanted.sort((a, b) => a.away - b.away)
    this.fetchNext()
  }

  fetchNext() {
    for (const { cx, cz, key } of this.wanted) {
      if (this.waiting.size >= AT_ONCE) return
      const again = !this.failed.has(key) || this.now() - this.failed.get(key) > RETRY_MS
      if (!this.town.chunks.has(key) && !this.waiting.has(key) && again) this.fetch(cx, cz, key)
    }
  }

  async fetch(cx, cz, key) {
    this.waiting.add(key)
    try {
      const text = await this.fetchText(`${cx}_${cz}.json`)
      // The file comes at any moment of a frame, and the steps begin with a frame of their own.
      await pause()
      const data = JSON.parse(text)
      await pause()
      // The page asks for tiles when its own copy is complete. The worker must have the chunk then, or it builds them without roads.
      this.post({ chunk: [cx, cz], text })
      await pause()
      await inSteps(this.town.adding(cx, cz, data), STEP_MS)
      this.failed.delete(key)
    } catch (error) {
      console.warn(`A part of the city could not be loaded and stays empty: ${error.message}`)
      this.failed.set(key, this.now())
    }
    this.waiting.delete(key)
    this.onChange([cx * CHUNK, (cx + 1) * CHUNK, cz * CHUNK, (cz + 1) * CHUNK])
    this.fetchNext()
  }
}
