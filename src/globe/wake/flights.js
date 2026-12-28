import { TREE, place } from '../../square/layout.js'
import { rng } from '../../random.js'
import { GARLANDS } from '../festive/streetLights.js'
import { ANGEL, BAND, DEVIL, DOOR, GREAT_BELL, LANTERN, OWL, SWITCH } from './districts.js'
import { GOLD, ICE, SNOW, STORM } from './Sparks.js'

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

  bridge(put, { walk, arrives }) {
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

  /** Snow slides from the nightcap and the shoulders of the house. */
  house(put, { walk, arrives }) {
    const random = rng(1793)
    for (let i = 0; i < 700; i++) {
      const [x, z] = around(random, [DOOR[0] - 0.4, DOOR[1] + 1.4], 4.6)
      put(x, walk(x, z, 0) + random.range(8, 14), z, 0.25 + random() ** 2 * 3.4, SNOW)
    }
    for (let i = 0; i < 1000; i++) {
      const [x, z] = around(random, DOOR, 34)
      put(x, walk(x, z, 0) + 0.1 + 6 * random() ** 2.4, z, arrives(x, z) + random.range(-0.1, 0.6), GOLD)
    }
  },

  /** Gold runs along each garland, one street after the other. */
  ruutli(put, { ground, arrives }) {
    const random = rng(1632)
    for (let i = 0; i < 300; i++) { const [x, z] = around(random, SWITCH, 0.7); put(x, ground(x, z) + 1.2 + 1.6 * random(), z, 0.15 + random() ** 2 * 1.2, GOLD) }
    for (const { a, b, middle } of GARLANDS) for (let i = 0; i < 85; i++) {
      const t = random()
      const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
      put(x, ground(...middle) + 5.9 - 3 * t * (1 - t) - 0.5 * random(), z, arrives(x, z) + random.range(-0.05, 0.6), GOLD)
    }
  },

  /** The snow on the stand of the owl and before the main building flies up. */
  university(put, { ground, arrives }) {
    const random = rng(1802)
    for (let i = 0; i < 500; i++) { const [x, z] = around(random, OWL, 1.3); put(x, ground(x, z) + 1 + 2.2 * random(), z, 0.3 + random() * 0.7, SNOW) }
    for (let i = 0; i < 1300; i++) {
      const [x, z] = [random.range(-128, -114), random.range(-140, -70)]
      put(x, ground(x, z) + 0.1 + 5 * random() ** 2.4, z, arrives(x, z) + random.range(-0.1, 0.6), GOLD)
    }
  },

  /** Gold rises from the band like notes, and then along the slope. */
  music(put, { ground, arrives }) {
    const random = rng(1816)
    for (let i = 0; i < 700; i++) { const [x, z] = around(random, BAND, 2.6); put(x, ground(x, z) + 0.8 + 2.8 * random(), z, 0.4 + random() * 5, GOLD) }
    for (let i = 0; i < 1300; i++) {
      const [x, z] = [random.range(-160, -126), random.range(8, 84)]
      put(x, ground(x, z) + 0.1 + 4 * random() ** 2.4, z, arrives(x, z) + random.range(-0.1, 0.6), GOLD)
    }
  },

  /** A ring of gold turns around the angel when it rises. */
  angel(put, { walk }) {
    const random = rng(1838)
    const high = walk(...ANGEL, 40)
    for (let i = 0; i < 900; i++) {
      const up = random()
      const a = up * 16 + random() * 0.8
      put(ANGEL[0] + Math.cos(a) * (0.9 + 0.7 * up), high + 0.8 + up * 5, ANGEL[1] + Math.sin(a) * (0.9 + 0.7 * up), 0.6 + up * 2.2 + random() * 0.3, GOLD)
    }
  },

  /** The snow on the bridge jumps when the devil wakes. */
  devil(put, { walk }) {
    const random = rng(1913)
    const high = walk(...DEVIL, 40)
    for (let i = 0; i < 700; i++) { const [x, z] = around(random, DEVIL, 2.4); put(x, high + 0.6 + 2.4 * random(), z, 0.3 + random() * 0.8, SNOW) }
  },

  /** Two gusts around the bell. */
  ruins(put, { walk, arrives }) {
    const random = rng(1889)
    const floor = walk(...GREAT_BELL, 50)
    for (const [count, r, from, lasts] of [[1200, 7, 0.8, 3], [1800, 16, 2, 3.5]]) for (let i = 0; i < count; i++) {
      const [x, z] = around(random, GREAT_BELL, r)
      put(x, Math.max(floor - 3, walk(x, z, 50)) + 8 * random() ** 1.8, z, from + random() * lasts, STORM)
    }
    for (let i = 0; i < 1100; i++) {
      const [x, z] = around(random, GREAT_BELL, 65)
      put(x, walk(x, z, 50) + 0.1 + 9 * random() ** 2, z, arrives(x, z) + random.range(-0.1, 0.8), GOLD)
    }
  },

  /** The finale. */
  town(put, { walk, arrives }) {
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
