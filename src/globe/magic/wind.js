/** Adds a triangle that faces the way of the normals of its corners. */
export function face({ position: p, normal: n, index }, a, b, c) {
  let side = 0
  for (let k = 0; k < 3; k++) {
    const [l, m] = [(k + 1) % 3, (k + 2) % 3]
    const cross = (p[b * 3 + l] - p[a * 3 + l]) * (p[c * 3 + m] - p[a * 3 + m]) - (p[b * 3 + m] - p[a * 3 + m]) * (p[c * 3 + l] - p[a * 3 + l])
    side += cross * (n[a * 3 + k] + n[b * 3 + k] + n[c * 3 + k])
  }
  if (side >= 0) index.push(a, b, c)
  else index.push(a, c, b)
}

/** A strip between two rows of points with the same number of points. */
export function strip(to, last, row) {
  for (let i = 1; i < row.length; i++) {
    face(to, last[i - 1], last[i], row[i])
    face(to, last[i - 1], row[i], row[i - 1])
  }
}
