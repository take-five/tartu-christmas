import * as THREE from 'three'
import { wallFrame } from '../../geo/MeshBuilder.js'

/** The frame of an inner wall from [u, v] `a` to `b`, its left and right end for a person in the hall. */
export function sideFrame(room, a, b, y) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const [ru, rv] = [(b[0] - a[0]) / length, (b[1] - a[1]) / length]
  const { at, right, into } = room.frame
  const mix = (u, v) => [right[0] * u + into[0] * v, right[1] * u + into[1] * v]
  return { ...wallFrame(at(...a), mix(ru, rv), mix(rv, -ru), y), length }
}

/** A piece of floor or ceiling at the height `y`, with holes. Outlines are in [u, v], and for a slope `y` is a function of a place. */
export function sheet(builder, room, ring, holes, y, up, colour) {
  const all = [ring, ...holes].flat()
  const points = [ring, ...holes].map((r) => r.map(([u, v]) => new THREE.Vector2(u, v)))
  for (const triangle of THREE.ShapeUtils.triangulateShape(points[0], points.slice(1))) {
    builder.poly(triangle.map((i) => {
      const [x, z] = room.frame.at(...all[i])
      return [x, typeof y === 'function' ? y(all[i]) : y, z]
    }), [0, up, 0], colour)
  }
}

export const rectangle = ([u0, v0, u1, v1]) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]]

/** A bar with the profile `line` of [d, y] in the frame `f`, from `s0` to `s1`, and from `low` to `high` above the line. `along` gives its top the metres along the line. */
export function bar(builder, f, s0, s1, line, low, high, colour, { along = false } = {}) {
  let far = 0
  for (let i = 1; i < line.length; i++) {
    const [[d0, y0], [d1, y1]] = [line[i - 1], line[i]]
    const long = Math.hypot(d1 - d0, y1 - y0)
    const [nd, ny] = [-(y1 - y0) / long, (d1 - d0) / long]
    const n = [f.n[0] * nd, ny, f.n[1] * nd]
    const quad = (h) => [f.at(s0, y0 + h, d0), f.at(s1, y0 + h, d0), f.at(s1, y1 + h, d1), f.at(s0, y1 + h, d1)]
    builder.poly(quad(high), n, colour, along ? [[s0, far], [s1, far], [s1, far + long], [s0, far + long]] : undefined)
    if (high - low > 0.001) {
      builder.poly(quad(low), n.map((v) => -v), colour)
      for (const [s, side] of [[s0, -1], [s1, 1]]) builder.poly([f.at(s, y0 + low, d0), f.at(s, y0 + high, d0), f.at(s, y1 + high, d1), f.at(s, y1 + low, d1)], [f.r[0] * side, 0, f.r[1] * side], colour)
    }
    far += long
  }
  if (high - low <= 0.001) return
  for (const [[d, y], side] of [[line[0], -1], [line.at(-1), 1]]) builder.poly([f.at(s0, y + low, d), f.at(s1, y + low, d), f.at(s1, y + high, d), f.at(s0, y + high, d)], [f.n[0] * side, 0, f.n[1] * side], colour)
}
