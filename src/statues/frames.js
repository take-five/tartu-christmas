// Coordinates with an origin, a turn and one scale. The rows of `turn` are the axes in the outer coordinates.
const { sin, cos } = Math

export const rotate = (m, [x, y, z]) => [x * m[0] + y * m[3] + z * m[6], x * m[1] + y * m[4] + z * m[7], x * m[2] + y * m[5] + z * m[8]]
export const unrotate = (m, [x, y, z]) => [x * m[0] + y * m[1] + z * m[2], x * m[3] + y * m[4] + z * m[5], x * m[6] + y * m[7] + z * m[8]]

/** Nod forward, then turn to the left of the figure, then lean to its left, in radians. */
export function rotation(nod, turn, lean) {
  const [a, b, c, d, e, f] = [cos(nod), sin(nod), cos(turn), sin(turn), cos(lean), sin(lean)]
  const point = ([x, y, z]) => {
    const [y1, z1] = [y * a - z * b, y * b + z * a]
    const [x2, y2] = [x * e + y1 * f, y1 * e - x * f]
    return [x2 * c + z1 * d, y2, z1 * c - x2 * d]
  }
  return [...point([1, 0, 0]), ...point([0, 1, 0]), ...point([0, 0, 1])]
}

export const frame = (origin, turn, scale) => ({ origin, turn, scale })
export const IDENTITY = frame([0, 0, 0], [1, 0, 0, 0, 1, 0, 0, 0, 1], 1)
export const apply = ({ origin, turn, scale }, p) => rotate(turn, p).map((v, i) => v * scale + origin[i])

export function compose(outer, inner) {
  const axes = [0, 3, 6].flatMap((i) => rotate(outer.turn, inner.turn.slice(i, i + 3)))
  return frame(apply(outer, inner.origin), axes, outer.scale * inner.scale)
}
