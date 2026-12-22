import { distanceToSegment, inside } from '../geo/polygon.js'
import { rng } from '../random.js'
import { TILE } from '../tiles/grid.js'

const PLOT = 32
// The map has real buildings up to 100 m outside the area where the player can walk.
const [FROM, TO] = [104, 420]

/** Simple houses outside the mapped area, so the town does not end in an empty field. The fog hides most of them. */
export function outskirtHouses(tx, tz, { area, terrain }) {
  const houses = []
  for (let i = 0; i < TILE / PLOT; i++) {
    for (let k = 0; k < TILE / PLOT; k++) {
      const [x, z] = [tx * TILE + (i + 0.5) * PLOT, tz * TILE + (k + 0.5) * PLOT]
      const away = Math.min(...area.map((p, n) => distanceToSegment(x, z, p, area[(n + 1) % area.length])))
      if (inside(area, x, z) || away < FROM || away > TO) continue
      const id = 9e9 + Math.imul(x, 7919) + z
      const random = rng(id)
      const [w, d, turn] = [random.range(5, 11), random.range(5, 8), random.range(-0.25, 0.25)]
      const [r, n] = [[Math.cos(turn), Math.sin(turn)], [-Math.sin(turn), Math.cos(turn)]]
      const ring = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => [x + r[0] * a + n[0] * b, z + r[1] * a + n[1] * b])
      if (random() < 0.2 || ring.some(([px, pz]) => terrain.bed(px, pz) < terrain.level + 0.5)) continue
      houses.push({ id, levels: 1 + Math.floor(random() * 4), kind: 'yes', ring })
    }
  }
  return houses
}
