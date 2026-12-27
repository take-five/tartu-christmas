import { TREE, place } from '../../square/layout.js'
import { rng } from '../../random.js'
import { GREAT_BELL, LANTERN } from './districts.js'
import { GOLD, ICE, STORM } from './Sparks.js'

const around = (random, [x, z], r) => { const a = random() * Math.PI * 2; const d = r * Math.sqrt(random()); return [x + Math.cos(a) * d, z + Math.sin(a) * d] }

/**
 * What flies in each wave, by the id of its stage. Each function gets put(x, y, z, birth, kind, fall) and the world:
 * `ground(x, z)`, `walk(x, z, from)`, `arrives(x, z)`, the points `eaves` of the facades around the square, and `tree` of the stage.
 */
export const FLIGHTS = {
  square(put, { ground, arrives, eaves, tree }) {
    const random = rng(1812)
    for (let i = 0; i < 3200; i++) {
      const [x, z] = place(random.range(-34, 146), random.range(-19, 19))
      put(x, ground(x, z) + 0.1 + 7 * random() ** 2.4, z, arrives(x, z) + random.range(-0.1, 0.5), GOLD)
    }
    const [tx, tz] = place(TREE.u, TREE.v)
    for (let i = 0; i < 900; i++) {
      const up = random()
      const a = up * 22 + random() * 0.9
      const r = TREE.radius * (1 - up) * 1.05 + 0.5
      put(tx + Math.cos(a) * r, ground(tx, tz) + 0.4 + up * TREE.height, tz + Math.sin(a) * r, tree.climbTimeAt(up) + random() * 0.25, GOLD)
    }
    for (let i = 0; i < 420 && eaves.length; i++) {
      const [x, y, z] = eaves[i % eaves.length]
      const [px, pz] = [x + random.range(-3.6, 3.6) * 0.944, z + random.range(-3.6, 3.6) * -0.33]
      put(px, y - random() * 1.5, pz, arrives(px, pz) + random() ** 2 * 3, ICE, Math.max(1, y - 1 - ground(px, pz)))
    }
  },

  river(put, { walk, arrives }) {
    const random = rng(1959)
    // The flame leaps up, then gold runs along the bridge, and then over the ice and both banks.
    for (let i = 0; i < 500; i++) {
      const [x, z] = around(random, LANTERN, 0.8)
      put(x, walk(x, z, 0) + 0.8 + 1.8 * random(), z, 0.35 + random() ** 2 * 1.6, GOLD)
    }
    for (let i = 0; i < 2300; i++) {
      const [s, d] = [random() * 64, random.range(-4.2, 4.2)]
      const [x, z] = [168.4 + 0.908 * s + 0.418 * d, -62.8 - 0.418 * s + 0.908 * d]
      put(x, walk(x, z, 0) + 6 * random() ** 1.7, z, arrives(x, z) + random.range(-0.1, 0.6), GOLD)
    }
    for (let i = 0; i < 2600; i++) {
      const [x, z] = around(random, [202, -72], 90)
      put(x, walk(x, z, 0) + 0.1 + 6 * random() ** 2.4, z, arrives(x, z) + random.range(-0.1, 0.7), GOLD)
    }
  },

  rest(put, { walk, arrives }) {
    const random = rng(1889)
    const floor = walk(...GREAT_BELL, 50)
    // Three gusts turn around the bell, each wider than the one before.
    for (const [count, r, from, lasts] of [[1500, 7, 0.8, 3], [2600, 16, 2.2, 4], [3800, 38, 4.2, 7]]) for (let i = 0; i < count; i++) {
      const [x, z] = around(random, GREAT_BELL, r)
      put(x, Math.max(floor - 3, walk(x, z, 50)) + 10 * random() ** 1.8, z, from + random() * lasts, STORM)
    }
    for (let i = 0; i < 2600; i++) {
      const [x, z] = around(random, GREAT_BELL, 150)
      put(x, walk(x, z, 50) + 0.1 + 12 * random() ** 2, z, arrives(x, z) + random.range(-0.1, 1.2), GOLD)
    }
  },
}
