/** A line of points [x, z] on the ground, with its length in metres. */
export class Line {
  length = 0
  #parts = []

  constructor(points) {
    for (const [i, [bx, bz]] of points.slice(1).entries()) {
      const [ax, az] = points[i]
      const long = Math.hypot(bx - ax, bz - az)
      this.#parts.push({ ax, az, dx: (bx - ax) / long, dz: (bz - az) / long, from: this.length, long })
      this.length += long
    }
  }

  /** The point [x, z] after `s` metres. */
  at(s) {
    const { ax, az, dx, dz, from, long } = this.#parts.findLast((part) => part.from <= s) ?? this.#parts[0]
    const t = Math.min(long, Math.max(0, s - from))
    return [ax + dx * t, az + dz * t]
  }

  /** The metres from the start of the line to its point that is nearest to a place, and the metres to that point. */
  nearest(x, z) {
    let [along, away] = [0, Infinity]
    for (const { ax, az, dx, dz, from, long } of this.#parts) {
      const t = Math.min(long, Math.max(0, (x - ax) * dx + (z - az) * dz))
      const d = Math.hypot(x - ax - dx * t, z - az - dz * t)
      if (d < away) [along, away] = [from + t, d]
    }
    return { along, away }
  }
}
