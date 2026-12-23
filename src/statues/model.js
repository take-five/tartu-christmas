import { add, cross, sub, unit } from './Clay.js'
import { sculpt } from './sculpture.js'
import { SCULPTURES } from './sculptures/index.js'
import { skin } from './skin.js'

/**
 * `close` is for a statue beside the player. `near` and `far` are in the mesh of a tile.
 * With `wide`, in cells, a coarse level does not lose thin limbs (see skin.js). `grow` makes the cells larger, `sides` is for the thin bars.
 */
export const LEVELS = {
  close: { grow: 1.1, wide: 0, sides: 7 },
  near: { grow: 3.2, wide: 0.3, sides: 4 },
  far: { grow: 5.5, wide: 0.3, sides: 3 },
}

const SHELTERED = 0
const OPEN_SKY = 1

/** Tube along points, with the first and the last ring closed by nothing, because both ends are inside something. */
function tube({ points, r }, sides) {
  const [position, normal, index] = [[], [], []]
  points.forEach((p, i) => {
    const way = unit(sub(points[Math.min(i + 1, points.length - 1)], points[Math.max(i - 1, 0)]))
    const u = unit(cross(way, Math.abs(way[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]))
    const v = cross(way, u)
    for (let k = 0; k < sides; k++) {
      const a = (k / sides) * Math.PI * 2
      const n = add(u.map((c) => c * Math.cos(a)), v, Math.sin(a))
      position.push(...add(p, n, r))
      normal.push(...n)
      if (!i) continue
      const [b, c] = [i * sides + k, i * sides + ((k + 1) % sides)]
      index.push(b - sides, c, b, b - sides, c - sides, c)
    }
  })
  return { position, normal, index, snow: normal.filter((_, i) => i % 3 === 1).map(() => SHELTERED) }
}

/** Both sides of a thin surface. Snow lies on the upper one. */
function twoSides({ position, index }) {
  const n = position.length / 3
  const sum = new Float64Array(position.length)
  const p = (i) => position.slice(i * 3, i * 3 + 3)
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = index.slice(i, i + 3)
    const face = cross(sub(p(b), p(a)), sub(p(c), p(a)))
    for (const v of [a, b, c]) for (let k = 0; k < 3; k++) sum[v * 3 + k] += face[k]
  }
  const normal = Array.from({ length: n }, (_, i) => unit([...sum.slice(i * 3, i * 3 + 3)])).flat()
  const under = position.map((v, i) => v - normal[i] * 0.008)
  return {
    position: [...position, ...under],
    normal: [...normal, ...normal.map((v) => -v)],
    index: [...index, ...index.map((_, i) => index[i - (i % 3) + 2 - (i % 3)] + n)],
    snow: Array.from({ length: n * 2 }, (_, i) => (i < n ? OPEN_SKY : SHELTERED)),
  }
}

/**
 * The mesh of a sculpture: { position, normal, shade, snow, index }. The unit is the metre of a life-size person,
 * and +z is the front. `shade` darkens hollows, and `snow` is 1 where snow can lie.
 */
export function modelOf(name, level) {
  const { grow, wide, sides } = LEVELS[level]
  const { parts, bars, sheets } = sculpt(SCULPTURES[name], grow > 2)
  const all = parts.flatMap(({ solids }) => solids)
  const pieces = [
    ...parts.map(({ solids, cell }) => skin(solids, cell * grow, { all, wide: wide * cell * grow })),
    ...bars.map((bar) => tube(bar, sides)),
    ...sheets.map(twoSides),
  ]
  const model = { position: [], normal: [], shade: [], snow: [], index: [] }
  for (const { position, normal, shade, snow, index } of pieces) {
    const base = model.position.length / 3
    for (const v of position) model.position.push(v)
    for (const v of normal) model.normal.push(v)
    for (const v of shade ?? snow.map(() => 1)) model.shade.push(v)
    for (const v of snow) model.snow.push(v)
    for (const i of index) model.index.push(i + base)
  }
  return model
}
