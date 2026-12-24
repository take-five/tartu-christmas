// Takes away a part of a bridge railing where a footpath leaves the bridge at the height of the ground.
// It writes the part to `noRail` in public/town. Run it again after a change of the bridges.
// Usage: node tools/ways/openRails.mjs
import { readFileSync, writeFileSync } from 'node:fs'
import { edge } from '../../src/geo/polygon.js'
import { walkedLines } from '../../src/town/paths.js'
import { index, loadTown } from '../../test/town/town.js'

/** A deck with this height above the ground or less has no need of a railing. */
const LOW = 0.2

/** The point where two segments cross, or null. */
function crossing([a, b], [c, d]) {
  const [r, s, q] = [[b[0] - a[0], b[1] - a[1]], [d[0] - c[0], d[1] - c[1]], [c[0] - a[0], c[1] - a[1]]]
  const size = r[0] * s[1] - r[1] * s[0]
  if (Math.abs(size) < 1e-9) return null
  const [t, u] = [(q[0] * s[1] - q[1] * s[0]) / size, (q[0] * r[1] - q[1] * r[0]) / size]
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null
}

const city = loadTown(...index.chunks)
const ways = walkedLines(city).flatMap(({ line }) => line.slice(1).map((b, i) => [line[i], b]))

for (const key of city.town.chunks.keys()) {
  const file = new URL(`../../public/town/${key.replace(',', '_')}.json`, import.meta.url)
  const data = JSON.parse(readFileSync(file))
  let changed = false
  for (const deck of city.town.chunks.get(key).decks) deck.line.slice(1).forEach((b, i) => {
    const { normal: [nx, nz], length } = edge([deck.line[i], b], 0)
    if (!length) return
    const height = (deck.heights[i] + deck.heights[i + 1]) / 2
    ;[0.08 - deck.left, deck.right - 0.08].forEach((d, side) => {
      if (!deck.rails[side] || deck.noRail?.[side].includes(i)) return
      const rail = [deck.line[i], b].map(([x, z]) => [x + nx * d, z + nz * d])
      const isLeft = ways.some((way) => {
        const p = crossing(rail, way)
        return p && Math.abs(height - city.terrain.ground(...p)) <= LOW
      })
      if (!isLeft) return
      const written = data.decks.find((o) => o.id === deck.id && o.line.length === deck.line.length * 2)
      written.noRail ??= [[], []]
      written.noRail[side].push(i)
      changed = true
      console.log(`bridge ${deck.id}, part ${i}, side ${side}`)
    })
  })
  if (changed) writeFileSync(file, JSON.stringify(data))
}
