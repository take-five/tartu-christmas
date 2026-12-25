import { rgb } from '../../geo/MeshBuilder.js'
import { bar } from './frames.js'
import { spark } from './pieces.js'
import { COVER } from './surfaces.js'

const [CONCRETE, STEEL, NIGHT, FRAME] = ['#a8a49c', '#8f8a82', '#0a0f1c', '#5f6b78'].map(rgb)
/** The height of the raw concrete at the edge of a floor, and of the gap below it. */
const [RAW, GAP] = [0.5, 0.07]

/** The edge of a floor in an opening: raw concrete, a dark gap and a white board below. `low` is the lower end, below 0. */
export function drawConcreteEdge(builder, f, low, white) {
  const quad = (y0, y1, colour) => builder.poly([f.at(0, y0), f.at(f.length, y0), f.at(f.length, y1), f.at(0, y1)], [f.n[0], 0, f.n[1]], colour)
  builder.surface = COVER.concrete
  quad(-RAW, 0, CONCRETE)
  builder.surface = COVER.plain
  quad(-RAW - GAP, -RAW, FRAME)
  quad(low, -RAW - GAP, white)
}

/** A railing of curved steel posts with wires between them and a round wooden rail, with small lamps below the rail. */
export function drawWireRail(builder, f, s0, s1, high, wood) {
  const count = Math.max(1, Math.round((s1 - s0) / 1.4))
  const line = [[0.03, -0.22], [0.05, 0.2], [0, 0.6], [-0.13, high - 0.05]]
  for (let k = 0; k <= count; k++) {
    const s = s0 + 0.04 + ((s1 - s0 - 0.08) * k) / count
    bar(builder, f, s - 0.025, s + 0.025, line, -0.055, 0.055, STEEL)
  }
  for (const [d, y] of [[0.05, 0.14], [0.05, 0.28], [0.03, 0.42], [0.01, 0.56], [-0.03, 0.7], [-0.08, 0.84]]) builder.box(f, s0, s1, y - 0.004, y + 0.004, d - 0.004, d + 0.004, STEEL, { back: true })
  builder.box(f, s0, s1, high - 0.05, high, -0.17, -0.1, wood, { back: true })
  for (let s = s0 + 0.15; s < s1; s += 0.3) spark(builder, f, 0.012, [s, high - 0.08, -0.12])
}

/** A high wall of glass with the evening behind it. */
export function drawNightGlass(builder, f, height) {
  const L = f.length
  const box = (a, b, y0, y1, d0, d1, colour) => builder.box(f, a, b, y0, y1, d0, d1, colour)
  box(0, L, 0, height, -0.14, -0.1, NIGHT)
  const count = Math.max(1, Math.round(L / 1.4))
  for (let k = 0; k <= count; k++) box((L * k) / count - 0.03, (L * k) / count + 0.03, 0, height, -0.1, 0, FRAME)
  for (const y of [0, 1.05, height - 0.06]) box(0, L, y, y + 0.06, -0.1, -0.02, FRAME)
}
