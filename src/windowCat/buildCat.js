import { skin } from '../statues/skin.js'
import { rng } from '../random.js'
import { coatAt } from './coat.js'
import { EARS, EYE, NECK, PARTS, SKULL, TAIL } from './sculpture.js'

export const BONES = ['ground', 'chest', 'head', 'earL', 'earR', 'tail1', 'tail2', 'tail3', 'tail4']
const bone = (name) => BONES.indexOf(name)

const { hypot, min, max, cos, sin, PI, sqrt } = Math
const sub = (a, b) => a.map((v, i) => v - b[i])
const unit = (v) => {
  const l = hypot(...v) || 1
  return v.map((c) => c / l)
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const smooth = (a, b, v) => {
  const t = min(1, max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

/** The tail as a line: where each point begins, and the joints at which it bends. */
const STARTS = TAIL.reduce((list, p, i) => [...list, i ? list[i - 1] + hypot(...sub(p, TAIL[i - 1]).slice(0, 3)) : 0], [])
const LENGTH = STARTS.at(-1)
const pointAt = (s) => {
  const i = min(TAIL.length - 2, max(0, STARTS.findLastIndex((from) => from <= s)))
  const t = (s - STARTS[i]) / (STARTS[i + 1] - STARTS[i])
  return TAIL[i].slice(0, 3).map((v, k) => v + (TAIL[i + 1][k] - v) * t)
}
const JOINTS = [0.45, 0.62, 0.77, 0.89].map((share) => share * LENGTH)

/** The joint of each bone in the rest pose. */
export const PIVOTS = {
  ground: [0, 0, 0], chest: [0, 0.12, -0.02], head: NECK, earL: EARS[0].base, earR: EARS[1].base,
  ...Object.fromEntries(JOINTS.map((s, i) => [`tail${i + 1}`, pointAt(s)])),
}

function alongTail(p) {
  let [best, along] = [Infinity, 0]
  for (let i = 1; i < TAIL.length; i++) {
    const [a, b] = [TAIL[i - 1], TAIL[i]]
    const way = sub(b.slice(0, 3), a)
    const size = hypot(...way)
    const t = min(1, max(0, sub(p, a).reduce((sum, v, k) => sum + v * way[k], 0) / size ** 2))
    const away = hypot(...sub(p, way.map((v, k) => a[k] + v * t)))
    if (away < best) [best, along] = [away, STARTS[i - 1] + t * size]
  }
  return along
}

/** The bones that move a point: [[bone, share], ...]. */
function bonesAt(part, p, along) {
  if (part === 'tail') {
    const bend = JOINTS.map((s) => smooth(s - 0.02, s + 0.02, along))
    return [[bone('ground'), 1 - bend[0]], ...bend.map((share, i) => [bone(`tail${i + 1}`), share - (bend[i + 1] ?? 0)])]
  }
  // The belly and the chest move with the breath, and the paws stay on the board.
  const breath = smooth(0.06, 0.15, p[1])
  if (part === 'body') return [[bone('chest'), breath], [bone('ground'), 1 - breath]]
  const turned = smooth(0.235, 0.303, p[1])
  const ear = smooth(0.372, 0.386, p[1])
  return [[bone('chest'), 1 - turned], [bone('head'), turned * (1 - ear)], [bone(p[0] > 0 ? 'earL' : 'earR'), turned * ear]]
}

/** Which way the hair lies, and its length in metres. */
function hairAt(part, p) {
  const [x, y, z] = p
  if (part === 'tail') {
    const s = alongTail(p)
    const [a, b] = [pointAt(max(0, s - 0.01)), pointAt(min(LENGTH, s + 0.01))]
    return { way: unit(sub(b, a)), length: 0.017 }
  }
  if (part === 'head') {
    const from = sub(p, [0, SKULL[1] - 0.006, SKULL[2] + 0.055])
    const away = hypot(...from)
    if (y < 0.307) return { way: [x * 4, -1, 0.1], length: 0.02 }
    const inEar = y > 0.379
    return { way: unit([from[0], from[1] + 0.01, from[2]]), length: inEar ? 0.006 : 0.003 + 0.012 * smooth(0.025, 0.075, away) }
  }
  if (y < 0.045) return { way: [0, -0.3, 1], length: 0.004 }
  return { way: [x * 2, -1, z > 0.03 ? 0.1 : -0.25], length: z > 0.03 && y > 0.14 ? 0.02 : y < 0.12 && z > 0.03 ? 0.006 : 0.013 }
}

const HAIRS = { body: 8500, head: 6500, tail: 2600 }
const WHISKERS = 7

class Mesh {
  position = []
  normal = []
  coat = []
  kind = []
  skinIndex = []
  skinWeight = []
  index = []

  get count() {
    return this.position.length / 3
  }

  /** `coat` is [dark, white, pink, light]. `kind` is 0 for skin and hair, 1 for the eyes and 2 for whiskers. */
  add(p, n, coat, bones, kind = 0) {
    this.position.push(...p)
    this.normal.push(...n)
    this.coat.push(...coat)
    this.kind.push(kind)
    const four = bones.filter(([, share]) => share > 0.001).sort((a, b) => b[1] - a[1]).slice(0, 4)
    const total = four.reduce((sum, [, share]) => sum + share, 0)
    for (let i = 0; i < 4; i++) {
      this.skinIndex.push(four[i]?.[0] ?? 0)
      this.skinWeight.push((four[i]?.[1] ?? 0) / total)
    }
  }

  blade(root, way, across, length, wide, n, coat, bones, kind) {
    const base = this.count
    for (const side of [-0.5, 0.5]) this.add(root.map((v, i) => v + across[i] * wide * side), n, coat, bones, kind)
    this.add(root.map((v, i) => v + way[i] * length), n, [...coat.slice(0, 3), min(1.25, coat[3] * 1.08)], bones, kind)
    this.index.push(base, base + 1, base + 2)
  }
}

function addHairs(mesh, part, { position, normal, shade }, random) {
  const count = position.length / 3
  for (let h = 0; h < HAIRS[part]; h++) {
    const i = Math.floor(random() * count)
    const [p, n] = [position, normal].map((list) => list.slice(i * 3, i * 3 + 3))
    if (part === 'head' && isBare(p)) continue
    const { way, length } = hairAt(part, p)
    const spread = way.map((v) => v + random.range(-0.3, 0.3))
    const flat = unit(spread.map((v, k) => v - n[k] * spread.reduce((sum, w, j) => sum + w * n[j], 0)))
    const lift = random.range(0.18, 0.5)
    const lies = unit(flat.map((v, k) => v + n[k] * lift))
    const along = part === 'tail' ? alongTail(p) : 0
    const { dark, white, pink } = coatAt(part, p, along)
    if (pink > 0.8) continue
    mesh.blade(p.map((v, k) => v - n[k] * 0.001), lies, unit(cross(lies, n)), length * random.range(0.6, 1.15), 0.0015, n, [dark, white, pink * 0.3, shade[i] * random.range(0.88, 1.08)], bonesAt(part, p, along))
  }
}

/** No long hair grows on the nose, on the lips and around the eyes. */
function isBare([x, y, z]) {
  const eye = hypot(Math.abs(x) - EYE.at[0], y - EYE.at[1], (z - EYE.at[2]) * 0.6)
  return eye < 0.0152 || hypot(x, y - SKULL[1] + 0.01, z - SKULL[2] - 0.054) < 0.011
}

function addEyes(mesh) {
  const [rows, columns] = [10, 16]
  for (const s of [1, -1]) {
    const base = mesh.count
    for (let i = 0; i <= rows; i++) for (let k = 0; k <= columns; k++) {
      // Half a ball around the direction of view.
      const [away, a] = [(i / rows) * PI * 0.5, (k / columns) * PI * 2]
      const n = [sin(away) * cos(a), sin(away) * sin(a), cos(away)]
      mesh.add(n.map((v, j) => v * EYE.r + EYE.at[j] * (j ? 1 : s) - (j === 2 ? 0.003 : 0)), n, [n[0] * s, n[1], n[2], s], [[bone('head'), 1]], 1)
    }
    for (let i = 0; i < rows; i++) for (let k = 0; k < columns; k++) {
      const a = base + i * (columns + 1) + k
      mesh.index.push(a, a + columns + 1, a + 1, a + 1, a + columns + 1, a + columns + 2)
    }
  }
}

function addWhiskers(mesh, random) {
  const head = [[bone('head'), 1]]
  for (const s of [1, -1]) {
    for (let i = 0; i < WHISKERS; i++) {
      const root = [s * (0.0165 + random() * 0.004), SKULL[1] - 0.013 - (i % 4) * 0.0032, SKULL[2] + 0.046 - (i % 3) * 0.003]
      const way = unit([s, random.range(-0.32, 0.12), random.range(-0.1, 0.25)])
      mesh.blade(root, way, [0, 1, 0], random.range(0.045, 0.066), 0.0009, [0, 0.4, 0.9], [0, 1, 0, 1], head, 2)
    }
    for (let i = 0; i < 3; i++) mesh.blade([s * (0.016 + i * 0.003), 0.3555, 0.102], unit([s * 0.5, 1, 0.35 - i * 0.1]), [1, 0, 0], 0.026, 0.0007, [0, 0.4, 0.9], [0, 1, 0, 1], head, 2)
  }
}

/** The arrays of the whole cat for one skinned mesh. It takes about a quarter of a second, so a worker calls it. */
export function buildCat() {
  const mesh = new Mesh()
  const random = rng(19)
  const all = PARTS.flatMap(({ solids }) => solids)
  for (const { name, solids, cell } of PARTS) {
    const made = skin(solids, cell, { all })
    const base = mesh.count
    for (let i = 0; i < made.shade.length; i++) {
      const [p, n] = [made.position, made.normal].map((list) => list.slice(i * 3, i * 3 + 3))
      const along = name === 'tail' ? alongTail(p) : 0
      const { dark, white, pink } = coatAt(name, p, along)
      mesh.add(p, n, [dark, white, pink, sqrt(max(0, made.shade[i]))], bonesAt(name, p, along))
    }
    for (const i of made.index) mesh.index.push(i + base)
    addHairs(mesh, name, made, random)
  }
  addEyes(mesh)
  addWhiskers(mesh, random)
  const { position, normal, coat, kind, skinIndex, skinWeight, index } = mesh
  return { position: new Float32Array(position), normal: new Float32Array(normal), coat: new Float32Array(coat), kind: new Float32Array(kind), skinIndex: new Uint16Array(skinIndex), skinWeight: new Float32Array(skinWeight), index: new Uint32Array(index) }
}
