/** Flat strips on a wall along a line of [s, y] points, `d` metres before it. For garlands, lattices and thin bars. */
export function strip(builder, wall, points, width, d, colour) {
  const out = [wall.n[0], 0, wall.n[1]]
  for (let k = 1; k < points.length; k++) {
    const [[s0, y0], [s1, y1]] = [points[k - 1], points[k]]
    const length = Math.hypot(s1 - s0, y1 - y0)
    const [ds, dy] = [((y0 - y1) / length) * (width / 2), ((s1 - s0) / length) * (width / 2)]
    builder.poly([wall.at(s0 - ds, y0 - dy, d), wall.at(s1 - ds, y1 - dy, d), wall.at(s1 + ds, y1 + dy, d), wall.at(s0 + ds, y0 + dy, d)], out, colour)
  }
}

/** Points on an ellipse around [s, y], from one angle to another in radians. 0 is along the wall. */
export const curve = ([s, y], [w, h], from, to, parts) =>
  Array.from({ length: parts + 1 }, (_, k) => from + ((to - from) * k) / parts).map((a) => [s + Math.cos(a) * w, y + Math.sin(a) * h])

/** A flat plate with any outline of [s, y] points, between two distances from the wall. */
export function plate(builder, wall, points, d0, d1, colour) {
  const middle = [0, 1].map((k) => points.reduce((sum, p) => sum + p[k], 0) / points.length)
  builder.concave(points.map(([s, y]) => wall.at(s, y, d1)), [wall.n[0], 0, wall.n[1]], colour)
  points.forEach(([s0, y0], k) => {
    const [s1, y1] = points[(k + 1) % points.length]
    const length = Math.hypot(s1 - s0, y1 - y0)
    let [a, b] = [(y1 - y0) / length, (s0 - s1) / length]
    if (a * ((s0 + s1) / 2 - middle[0]) + b * ((y0 + y1) / 2 - middle[1]) < 0) [a, b] = [-a, -b]
    builder.poly([wall.at(s0, y0, d0), wall.at(s1, y1, d0), wall.at(s1, y1, d1), wall.at(s0, y0, d1)], [wall.r[0] * a, b, wall.r[1] * a], colour)
  })
}
