import * as THREE from 'three'
import { rng } from '../random.js'
import { PRESENTS, TREE, groundAt } from './layout.js'
import { WHITE_SNOW } from './house.js'
import { ball, bulb, cookie, geometryOf, rod, softBox, turned } from './toy/shapes.js'
import { BULB, FELT, GLOSS, GLOW, GOLD, SNOW, WOOD } from './toy/finish.js'

const TIERS = 7
const COLOURS = ['#d8343f', '#f2b84a', '#3f7fc4', '#e9e2d6', '#c8437e', '#3f9a78']

/** A skirt of felt with soft tongues along its lower edge. `cover` is the share from the top that it has, less than 1 for snow. */
function skirt(radius, high, tongues, cover = 1, more = 0) {
  const [around, rings] = [tongues * 5, 7]
  const [position, index] = [[], []]
  for (let j = 0; j <= rings; j++) for (let i = 0; i <= around; i++) {
    const a = (i / around) * Math.PI * 2
    const tongue = Math.abs(Math.sin((a * tongues) / 2))
    const t = (j / rings) * cover * (cover < 1 ? 0.72 + 0.28 * Math.abs(Math.sin((a * tongues) / 2 + 0.8)) : 1)
    // The last ring turns in below the edge.
    const isRim = j === rings
    const r = (radius * t ** 0.85 * (0.9 + 0.1 * tongue) + more) * (isRim ? 0.93 : 1)
    const y = high * (1 - t) - 0.9 * t ** 3 * (0.4 + tongue * 0.6) * (radius / 5) + more - (isRim ? more + 0.12 : 0)
    position.push(Math.cos(a) * r, y, Math.sin(a) * r)
  }
  for (let j = 0; j < rings; j++) for (let i = 0; i < around; i++) {
    const k = j * (around + 1) + i
    index.push(k, k + 1, k + around + 2, k, k + around + 2, k + around + 1)
  }
  return geometryOf(position, index)
}

/** The large Christmas tree of the square, sewn from felt. */
export function christmasTree(box) {
  const { x, z, height } = TREE
  const random = rng(24)
  box.place([x, 0, z], 0.3, () => {
    box.add(WOOD, '#7a4e36', turned([[1.1, 0], [0.8, 0.8], [0.7, 3]], 12))
    box.add(WOOD, '#a5343a', turned([[1.9, 0], [2.1, 1.1], [2.2, 1.2], [2, 1.3], [1.6, 1.1]], 16))
    const step = (height - 5.2) / TIERS
    for (let k = 0; k < TIERS; k++) {
      const radius = 5.4 * (1 - k / (TIERS + 0.7)) ** 0.92
      const [y, high] = [2.2 + k * step, step * 1.75 + 0.5]
      const tongues = 13 - k
      box.place([0, y, 0], k * 0.7, () => {
        box.add(FELT, ['#1d5a3e', '#3c8a57'], skirt(radius, high, tongues))
        box.add(SNOW, WHITE_SNOW, skirt(radius, high, tongues, 0.6, 0.13))
        // A bauble hangs from each second tongue, and small lamps lie on the others.
        for (let i = 0; i < tongues; i++) {
          const a = ((i + 0.5) / tongues) * Math.PI * 2
          const [bx, bz] = [Math.cos(a) * radius * 0.97, Math.sin(a) * radius * 0.97]
          const low = -0.95 * (radius / 5)
          if (i % 2) {
            const size = random.range(0.26, 0.4) * (1 - k * 0.05)
            box.add(GLOSS, COLOURS[(i + k * 2) % COLOURS.length], ball(size, 12), [bx, low - size * 0.7, bz])
            box.add(GOLD, '#e8b860', turned([[0.1, 0], [0.1, 0.12], [0, 0.16]], 7), [bx, low + size * 0.25, bz])
          } else box.add(BULB, ['#ffb845', '#ff6a4a', '#ffdc96', '#58b4ff'][(i / 2 + k) % 4], bulb(0.17), [bx * 1.02, low + 0.05, bz * 1.02])
          box.add(BULB, '#ffc668', bulb(0.11), [Math.cos(a + 0.2) * radius * 0.72, high * 0.29 + 0.1, Math.sin(a + 0.2) * radius * 0.72])
        }
      })
    }
    const star = Array.from({ length: 10 }, (_, k) => [Math.sin((k / 5) * Math.PI) * (k % 2 ? 0.62 : 1.45), Math.cos((k / 5) * Math.PI) * (k % 2 ? 0.62 : 1.45)])
    box.add(GLOW, ['#ff9f2e', '#ffdf8c'], cookie(star, 0.5, 0.14), [0, height + 0.35, -0.25], [0, 0.2, 0])
  }, (p) => { p.x += 0.5 * Math.sin(p.y * 0.16) })
  PRESENTS.forEach(([px, pz, r], k) => present(box, px, pz, r, k))
}

function present(box, x, z, r, k) {
  const [paper, ribbon] = [['#c8333c', '#f3dfae'], ['#3f7a9a', '#f0f0f0'], ['#e8b04a', '#a8283a'], ['#5d8a55', '#f3dfae']][k % 4]
  const s = r * 1.5
  const high = s * [0.8, 1.05, 0.65, 0.9][k % 4]
  box.place([x, groundAt(x, z), z], k * 0.9 + 0.3, () => {
    box.add(WOOD, paper, softBox(s, high, s, 0.1), [0, high / 2, 0])
    box.add(FELT, ribbon, softBox(s * 0.2, high + 0.06, s + 0.06, 0.03), [0, high / 2, 0])
    box.add(FELT, ribbon, softBox(s + 0.06, high + 0.06, s * 0.2, 0.03), [0, high / 2, 0])
    for (const side of [-1, 1]) box.add(FELT, ribbon, new THREE.TorusGeometry(s * 0.17, s * 0.06, 6, 12), [side * s * 0.17, high + s * 0.13, 0], [0.3, 0, side * 0.5], [1, 0.75, 1])
    box.add(SNOW, WHITE_SNOW, ball(s * 0.32, 9), [s * 0.22, high, -s * 0.2], [0, 0, 0], [1, 0.3, 0.9])
  })
}

/** An old lantern with a warm lamp, a garland and a cap of snow. */
export function lantern(box, x, z, height) {
  box.place([x, groundAt(x, z), z], x + z, () => {
    const iron = '#39465a'
    box.add(WOOD, iron, turned([[0.42, 0], [0.42, 0.25], [0.24, 0.45], [0.16, 0.9], [0.12, 2.6], [0.2, 2.75], [0.12, 2.9], [0.12, height - 0.75], [0.36, height - 0.6], [0.4, height - 0.5]], 10))
    for (let k = 0; k < 6; k++) box.add(FELT, k % 2 ? '#2f7a4c' : '#c8333c', new THREE.TorusGeometry(0.17, 0.085, 4, 8), [0, 0.95 + k * 0.3, 0], [Math.PI / 2 + 0.35, 0, 0])
    box.add(GLOW, ['#ff9a35', '#ffdf98'], turned([[0.3, 0], [0.42, 0.75], [0, 0.76]], 8), [0, height - 0.48, 0])
    for (let k = 0; k < 4; k++) {
      const a = (k + 0.5) * (Math.PI / 2)
      box.add(WOOD, iron, rod([Math.cos(a) * 0.33, height - 0.5, Math.sin(a) * 0.33], [Math.cos(a) * 0.46, height + 0.3, Math.sin(a) * 0.46], 0.045, 5))
    }
    box.add(WOOD, iron, turned([[0.6, 0], [0.55, 0.12], [0.2, 0.45], [0, 0.5]], 10), [0, height + 0.26, 0])
    box.add(SNOW, WHITE_SNOW, turned([[0.5, 0], [0.54, 0.12], [0.36, 0.34], [0, 0.48]], 10), [0, height + 0.42, 0])
  }, (p) => { p.x += Math.sin(x * 7) * 0.03 * p.y })
}
