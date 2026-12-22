import { rgb } from '../../geo/MeshBuilder.js'

const COLOURS = ['#a08e80', '#8a7f78', '#b0a08c', '#93745f', '#7d7a78', '#a78a72'].map((c) => rgb(c))

/** Round field stones of many colours in the face of a wall. The wall behind them is the mortar. */
export function fieldStones(builder, wall, [s0, s1], [y0, y1], random, size = 0.55) {
  const rows = Math.round((y1 - y0) / size)
  const columns = Math.round((s1 - s0) / (size * 1.15))
  const [w, h] = [(s1 - s0) / columns, (y1 - y0) / rows]
  for (let row = 0; row < rows; row++) for (let k = 0; k < columns; k++) {
    const shift = row % 2 ? 0.2 : -0.2
    const [s, y] = [s0 + (k + 0.5 + shift + random.range(-0.1, 0.1)) * w, y0 + (row + 0.5 + random.range(-0.08, 0.08)) * h]
    const [a, b, turn] = [w * random.range(0.4, 0.53), h * random.range(0.4, 0.54), random()]
    const points = Array.from({ length: 7 }, (_, i) => {
      const angle = ((i + turn) / 7) * Math.PI * 2
      return wall.at(Math.min(s1, Math.max(s0, s + Math.cos(angle) * a)), Math.min(y1, Math.max(y0, y + Math.sin(angle) * b)), 0.015)
    })
    builder.poly(points, [wall.n[0], 0, wall.n[1]], random.pick(COLOURS))
  }
}
