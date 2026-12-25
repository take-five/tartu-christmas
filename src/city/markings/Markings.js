import { TILE, keyOf } from '../../tiles/grid.js'
import { arrowParts } from './arrows.js'
import { BAY, CROSSINGS, LINES, STOP_LINE } from './sizes.js'

const [LINE_BY_ID, CROSSING_BY_ID] = [LINES, CROSSINGS].map((kinds) => Object.values(kinds).sort((a, b) => a.id - b.id))

/**
 * One stroke of paint on the ground: from `a` to `b`, with half its width at both ends. With a `period` it is a row of
 * bars, each `on` long. `phase` is the distance from the start of a bar to `a`.
 */
const stroke = (a, b, w0, w1 = w0, { on = 0, period = 0 } = {}, phase = 0) => ({ a, b, w0, w1, on, period, phase })

/** Points on the ground from places along and to the right of a direction. */
const frameAt = (x, z, angle) => {
  const [dx, dz] = [Math.cos(angle), Math.sin(angle)]
  return (t, d) => [x + dx * t - dz * d, z + dz * t + dx * d]
}

function lineStrokes(points, kind) {
  const out = []
  let s = 0
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]]
    const length = Math.hypot(b[0] - a[0], b[1] - a[1])
    if (!length) continue
    const [nx, nz] = [-(b[1] - a[1]) / length, (b[0] - a[0]) / length]
    for (const d of kind.twin ? [-kind.twin / 2, kind.twin / 2] : [0]) {
      out.push(stroke([a[0] + nx * d, a[1] + nz * d], [b[0] + nx * d, b[1] + nz * d], kind.width / 2, undefined, kind, kind.period ? s % kind.period : 0))
    }
    s += length
  }
  return out
}

/** `angle` is the direction of the street, and `half` is half the length of the crossing from kerb to kerb. */
export function crossingStrokes(x, z, angle, half, { on, period, deep, row }) {
  const at = frameAt(x, z, angle)
  // The row begins and ends with a whole bar.
  const length = Math.floor((half * 2 + period - on) / period) * period - (period - on)
  if (length <= 0) return []
  const rows = row ? [-(deep - row) / 2, (deep - row) / 2] : [0]
  return rows.map((t) => stroke(at(t, -length / 2), at(t, length / 2), (row ?? deep) / 2, undefined, { on, period }))
}

const arrowStrokes = (x, z, angle, bits) => {
  const at = frameAt(x, z, angle)
  return arrowParts(bits).map(([t0, d0, t1, d1, w0, w1]) => stroke(at(t0, d0), at(t1, d1), w0, w1))
}

/** A row of parking spaces: thin bars across the row. A row begins and ends with a line. */
const bayStroke = ([x, z, angle, count]) => {
  const at = frameAt(x / 10, z / 10, angle / 1000)
  return stroke(at(-BAY.on / 2, 0), at(count * BAY.period + BAY.on / 2, 0), BAY.deep / 2, undefined, BAY)
}

const isOn = (deck) => (list) => Boolean(list[deck])

/** All strokes of the file public/town/markings.json: { ground, decks }. Lengths there are in cm and angles in mrad, and a row of parking spaces starts at a place in dm. */
export function unpackMarkings({ lines, stops, crossings, arrows, bays = [] }) {
  const of = (deck) => {
    const here = (list) => list.filter((item) => isOn(1)(item) === deck)
    return [
      ...here(lines).flatMap(([id, , x0, z0, ...deltas]) => {
        let [x, z] = [x0, z0]
        const points = [[x / 100, z / 100]]
        for (let i = 0; i < deltas.length; i += 2) points.push([(x += deltas[i]) / 100, (z += deltas[i + 1]) / 100])
        return lineStrokes(points, LINE_BY_ID[id])
      }),
      ...here(stops).map(([, , x, z, angle, half]) => {
        const at = frameAt(x / 100, z / 100, angle / 1000)
        return stroke(at(0, -half / 100), at(0, half / 100), STOP_LINE / 2)
      }),
      ...here(crossings).flatMap(([id, , x, z, angle, half]) => crossingStrokes(x / 100, z / 100, angle / 1000, half / 100, CROSSING_BY_ID[id])),
      ...(deck ? [] : bays.map(bayStroke)),
      ...here(arrows).flatMap(([bits, , x, z, angle]) => arrowStrokes(x / 100, z / 100, angle / 1000, bits)),
    ]
  }
  return { ground: of(false), decks: of(true) }
}

/** Cells along the side of a tile, their size, and how far around itself a cell knows the strokes, in metres. */
export const CELLS = 32
export const CELL = TILE / CELLS
export const REACH = 1
/** Texels in one row of the map. The first CELLS rows have one texel for each cell, and the strokes come after them. */
export const ACROSS = CELLS

const isNear = ({ a, b, w0, w1 }, x, z, half) => {
  // Separating axes of the stroke and a square around (x, z).
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [dx, dz] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const w = Math.max(w0, w1)
  const [cx, cz] = [(a[0] + b[0]) / 2 - x, (a[1] + b[1]) / 2 - z]
  const [ex, ez] = [(Math.abs(dx) * length) / 2 + Math.abs(dz) * w, (Math.abs(dz) * length) / 2 + Math.abs(dx) * w]
  const own = half * (Math.abs(dx) + Math.abs(dz))
  return Math.abs(cx) < ex + half && Math.abs(cz) < ez + half && Math.abs(cx * dx + cz * dz) < length / 2 + own && Math.abs(cz * dx - cx * dz) < w + own
}

/** The markings of the city by tile, and the paving that data/streets describes. Both are pieces of the same form. */
export class Markings {
  constructor(data, paving = []) {
    const { ground, decks } = unpackMarkings(data)
    this.paving = this.split(paving, REACH)
    this.ground = this.split(ground, REACH)
    this.decks = this.split(decks, 0)
  }

  split(strokes, grow) {
    const tiles = new Map()
    for (const s of strokes) {
      const w = Math.max(s.w0, s.w1) + grow
      const [x0, x1] = [Math.min(s.a[0], s.b[0]) - w, Math.max(s.a[0], s.b[0]) + w].map((v) => Math.floor(v / TILE))
      const [z0, z1] = [Math.min(s.a[1], s.b[1]) - w, Math.max(s.a[1], s.b[1]) + w].map((v) => Math.floor(v / TILE))
      for (let tx = x0; tx <= x1; tx++) for (let tz = z0; tz <= z1; tz++) {
        const key = keyOf(tx, tz)
        if (!tiles.has(key)) tiles.set(key, [])
        tiles.get(key).push(s)
      }
    }
    return tiles
  }

  /** Strokes on bridges whose middle is in a tile. */
  onDecks(tx, tz) {
    return (this.decks.get(keyOf(tx, tz)) ?? []).filter(({ a, b }) => Math.floor((a[0] + b[0]) / 2 / TILE) === tx && Math.floor((a[1] + b[1]) / 2 / TILE) === tz)
  }

  /**
   * The strokes of one tile for the ground shader, as rows of ACROSS texels with four numbers, or null. A texel for each
   * cell has the place and the number of its strokes, and then of its paving. Each stroke has two texels: its ends, and its widths and bars.
   * A piece of paving has its ends, and its widths and its kind.
   */
  map(tx, tz) {
    const [strokes, paving] = [this.ground, this.paving].map((tiles) => tiles.get(keyOf(tx, tz)) ?? [])
    if (!strokes.length && !paving.length) return null
    const head = new Float32Array(CELLS * CELLS * 4)
    const body = []
    const [ox, oz] = [tx * TILE, tz * TILE]
    for (let k = 0; k < CELLS; k++) for (let i = 0; i < CELLS; i++) {
      const [x, z] = [ox + (i + 0.5) * CELL, oz + (k + 0.5) * CELL]
      const [here, laid] = [strokes, paving].map((list) => list.filter((s) => isNear(s, x, z, CELL / 2 + REACH)))
      const first = CELLS * CELLS + body.length / 4
      head.set([first, here.length, first + here.length * 2, laid.length], (k * CELLS + i) * 4)
      for (const { a, b, w0, w1, on, period, phase } of here) {
        // Only a stroke without bars can change its width, so the last three numbers have two meanings.
        body.push(a[0] - ox, a[1] - oz, b[0] - ox, b[1] - oz, w0, period, period ? on : w1, phase)
      }
      for (const { a, b, w0, w1, kind } of laid) body.push(a[0] - ox, a[1] - oz, b[0] - ox, b[1] - oz, w0, w1, kind, 0)
    }
    const rows = CELLS + Math.ceil(body.length / 4 / ACROSS)
    const out = new Float32Array(rows * ACROSS * 4)
    out.set(head)
    out.set(body, head.length)
    return out
  }
}
