const { sin, cos, atan2 } = Math

/** The lean of a surface under a thing that looks along `heading`, as { y, pitch, roll }. */
export function slopeAt(ground, x, z, heading, long = 0.42, wide = 0.18) {
  const [fx, fz] = [sin(heading), cos(heading)]
  const [front, back, left, right] = [[fx, fz, long], [fx, fz, -long], [fz, -fx, wide], [fz, -fx, -wide]].map(([dx, dz, d]) => ground(x + dx * d, z + dz * d))
  return { y: (front + back) / 2, pitch: atan2(back - front, 2 * long), roll: atan2(left - right, 2 * wide) }
}
