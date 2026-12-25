import { faceNormal } from '../../city/building.js'

const upwards = (points) => {
  const n = faceNormal(points)
  return n[1] < 0 ? n.map((v) => -v) : n
}

/**
 * A roof above the rectangle `u`, `v` of a plan, with its ridge along `along`. `ends` are the places of the ends of the ridge.
 * An end above the edge of the rectangle has a gable, and any other end has a hip. The eaves stand out by `over`.
 */
export function planRoof(builder, at, { u, v, eave, ridge, along = 'u', ends, over = 0.4, colour }) {
  const [a, b] = along === 'u' ? [u, v] : [v, u]
  const p = (s, y, t) => {
    const [x, z] = along === 'u' ? at(s, t) : at(t, s)
    return [x, y, z]
  }
  const m = (b[0] + b[1]) / 2
  const [a0, a1] = [a[0] - (ends[0] > a[0] ? over : 0), a[1] + (ends[1] < a[1] ? over : 0)]
  const [low, high] = [b[0] - over, b[1] + over]
  for (const t of [low, high]) {
    const side = [p(a0, eave, t), p(a1, eave, t), p(ends[1], ridge, m), p(ends[0], ridge, m)]
    builder.poly(side, upwards(side), colour)
  }
  for (const [s, end] of [[a0, ends[0]], [a1, ends[1]]]) {
    if (Math.abs(s - end) < 0.01) continue
    const hip = [p(s, eave, low), p(s, eave, high), p(end, ridge, m)]
    builder.poly(hip, upwards(hip), colour)
  }
}
