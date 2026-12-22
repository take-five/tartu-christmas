import { SANS } from './glyphs.js'

const SPACE = 0.36

/** Both edges of a thick line. The corners are mitred, and a limit stops spikes at sharp ones. */
function outline(points, half) {
  // An arc starts almost at the end of the line before it. That tiny step has no useful direction.
  const line = points.filter((p, i) => !i || Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]) > 1e-6)
  const closed = line.length > 3 && Math.hypot(line[0][0] - line.at(-1)[0], line[0][1] - line.at(-1)[1]) < 1e-6
  const way = line.slice(1).map((q, i) => {
    const [dx, dy] = [q[0] - line[i][0], q[1] - line[i][1]]
    const l = Math.hypot(dx, dy) || 1
    return [dx / l, dy / l]
  })
  return line.map(([x, y], i) => {
    const a = way[i - 1] ?? (closed ? way.at(-1) : way[0])
    const b = way[i] ?? (closed ? way[0] : way.at(-1))
    const k = half / Math.max(0.45, 1 + a[0] * b[0] + a[1] * b[1])
    const [nx, ny] = [-(a[1] + b[1]) * k, (a[0] + b[0]) * k]
    return [[x + nx, y + ny], [x - nx, y - ny]]
  })
}

/** Width of a text whose capitals are 1 high. */
export function widthOf(text, font = SANS, gap = 0.24) {
  return [...text].reduce((sum, c) => sum + (c === ' ' ? SPACE : font[c][0]) + gap, -gap)
}

/**
 * Letters as real bodies in front of a wall, read from outside. `s` is the middle of the text and `y` its base line.
 * `width` stretches or narrows the text. `weight` is the thickness of the lines as a share of the height.
 * `lean` slants the letters. Without `sides` only the fronts are drawn, for a glow or for a distant view.
 */
export function lettering(builder, wall, text, { s, y, height, width, weight = 0.14, gap = 0.24, d = 0.1, depth = 0.12, colour, font = SANS, lean = 0, sides = true, back = false }) {
  const total = widthOf(text, font, gap)
  const across = width ? width / total : height
  // A person who looks at the wall has this direction on the right.
  const right = wall.r[0] * wall.n[1] - wall.r[1] * wall.n[0] > 0 ? 1 : -1
  const put = ([x, h], e) => wall.at(s + right * (x + h * lean * (height / across) - total / 2) * across, y + h * height, e)
  const { n, r } = wall
  let x = 0
  for (const c of text) {
    if (c === ' ') {
      x += SPACE + gap
      continue
    }
    const [advance, ...lines] = font[c]
    for (const line of lines) {
      const rim = outline(line, weight / 2).map((pair) => pair.map(([u, v]) => [u + x, v]))
      for (let i = 1; i < rim.length; i++) {
        const [[a, b], [p, q]] = [rim[i - 1], rim[i]]
        const corners = [a, b, q, p]
        builder.poly(corners.map((c) => put(c, d + depth)), [n[0], 0, n[1]], colour)
        if (back) builder.poly(corners.map((c) => put(c, d)), [-n[0], 0, -n[1]], colour)
        if (!sides) continue
        for (const [from, to, sign] of [[a, p, 1], [b, q, -1]]) {
          const [dx, dy] = [to[0] - from[0], to[1] - from[1]]
          const l = Math.hypot(dx, dy) || 1
          const [nx, ny] = [(-dy / l) * sign * right, (dx / l) * sign]
          builder.poly([put(from, d), put(to, d), put(to, d + depth), put(from, d + depth)], [r[0] * nx, ny, r[1] * nx], colour)
        }
      }
      if (!sides) continue
      for (const [[a, b], [p, q], sign] of [[rim[0], rim[1], -1], [rim.at(-1), rim.at(-2), -1]]) {
        const [dx, dy] = [(p[0] + q[0] - a[0] - b[0]) / 2, (p[1] + q[1] - a[1] - b[1]) / 2]
        const l = Math.hypot(dx, dy) || 1
        builder.poly([put(a, d), put(b, d), put(b, d + depth), put(a, d + depth)], [((r[0] * dx) / l) * sign * right, (dy / l) * sign, ((r[1] * dx) / l) * sign * right], colour)
      }
    }
    x += advance + gap
  }
  return total * across
}
