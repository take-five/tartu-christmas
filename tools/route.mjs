import { place } from '../src/square/layout.js'

// From the river end through the market, around the tree and back. The first
// part is a walk. The rest is a run, which brings new things into view fastest.
const POINTS = [
  { u: 100, v: 0 },
  { u: 84, v: 0 },
  { u: 36, v: 0, run: true },
  { u: 25, v: 7.5, run: true },
  { u: 6, v: 7.5, run: true },
  { u: 6, v: -7.5, run: true },
  { u: 25, v: -7.5, run: true },
  { u: 36, v: 0, run: true },
  { u: 84, v: 0, run: true },
]

export const ROUTE = POINTS.map(({ u, v, run = false }) => {
  const [x, z] = place(u, v)
  return { x, z, run }
})
