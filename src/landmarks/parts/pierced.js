import * as THREE from 'three'

/** Points [s, y] of a round arch above an opening, from its right end to its left end. */
export const arc = (s0, s1, y, parts = 10) => Array.from({ length: parts + 1 }, (_, k) => {
  const [a, r] = [(k / parts) * Math.PI, (s1 - s0) / 2]
  return [(s0 + s1) / 2 + Math.cos(a) * r, y + Math.sin(a) * r]
})

/**
 * A wall of any outline [s, y], with holes that people see through. `thick` metres behind the front is its back.
 * `reveals` are the lines of the outline that need a depth, as the edges of an arch that is open below.
 */
export function pierced(builder, wall, outline, colour, { holes = [], thick = 0, reveals = [], d = 0, inner = colour } = {}) {
  const flat = [outline, ...holes].map((ring) => ring.map(([s, y]) => new THREE.Vector2(s, y)))
  const points = [outline, ...holes].flat()
  const out = [wall.n[0], 0, wall.n[1]]
  for (const triangle of THREE.ShapeUtils.triangulateShape(flat[0], flat.slice(1))) {
    const corners = triangle.map((i) => points[i])
    builder.poly(corners.map(([s, y]) => wall.at(s, y, d)), out, colour)
    if (thick) builder.poly(corners.map(([s, y]) => wall.at(s, y, d - thick)), out.map((v) => -v), inner)
  }
  if (!thick) return
  for (const [line, closed] of [...holes.map((h) => [h, true]), ...reveals.map((r) => [r, false])]) {
    // A reveal looks towards the middle of its opening.
    const middle = [0, 1].map((k) => (Math.min(...line.map((p) => p[k])) + Math.max(...line.map((p) => p[k]))) / 2)
    line.forEach((p, i) => {
      if (!closed && i === line.length - 1) return
      const q = line[(i + 1) % line.length]
      const l = Math.hypot(q[0] - p[0], q[1] - p[1])
      if (l < 1e-6) return
      let n = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l]
      if ((middle[0] - p[0]) * n[0] + (middle[1] - p[1]) * n[1] < 0) n = n.map((v) => -v)
      builder.poly([wall.at(...p, d), wall.at(...q, d), wall.at(...q, d - thick), wall.at(...p, d - thick)], [wall.r[0] * n[0], n[1], wall.r[1] * n[0]], inner)
    })
  }
}
