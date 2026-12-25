import * as THREE from 'three'
import { area } from '../geo/polygon.js'
import { lettering, widthOf } from '../landmarks/parts/lettering.js'

const ROUND = 20
const INK = [0.03, 0.026, 0.024]

/** A box in the frame `f` of a piece, with its middle at `s`, and its back and front at `d0` and `d1`. */
export const box = (builder, f, s, w, y0, y1, d0, d1, colour, topColour = colour) => builder.box(f, s - w / 2, s + w / 2, y0, y1, d0, d1, colour, { back: true, topColour })

/** The obstacle of a piece with straight sides. */
export const plot = (f, w, d0, d1) => {
  const ring = [[-w / 2, d0], [w / 2, d0], [w / 2, d1], [-w / 2, d1]].map(([s, d]) => {
    const [x, , z] = f.at(s, 0, d)
    return [x, z]
  })
  return { ring: area(ring) > 0 ? ring : ring.reverse() }
}
/** The obstacle of a round piece. */
export const post = (f, r) => {
  const [x, , z] = f.at(0, 0, 0)
  return { x, z, r }
}

/** Puts a three.js geometry at a place in the frame. Its x goes along the piece, and its z to the front. */
export const put = (builder, f, geometry, [s, y, d], colour) => {
  const [x, , z] = f.at(0, 0, 0)
  const turned = new THREE.Matrix4().makeBasis(new THREE.Vector3(f.n[1], 0, -f.n[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(f.n[0], 0, f.n[1])).setPosition(x, 0, z)
  const [px, py, pz] = f.at(s, y, d)
  builder.add(geometry, turned.setPosition(px, py, pz), colour)
}
export const disc = (builder, f, r, y0, y1, colour, s = 0, d = 0) => put(builder, f, new THREE.CylinderGeometry(r, r, y1 - y0, r < 0.1 ? 8 : ROUND), [s, (y0 + y1) / 2, d], colour)
export const lump = (builder, f, [w, h, long = w], at, colour) => put(builder, f, new THREE.SphereGeometry(1, ...(w < 0.06 ? [7, 4] : [9, 6])).scale(w, h, long), at, colour)
/** A round thing from its outline `points`, [radius, height] from the foot up. */
export const lathe = (builder, f, points, at, colour, sides = 12) => put(builder, f, new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides), at, colour)
/** A round stick from one place to another, `thick` metres from its middle to its side. */
export function leg(builder, f, [s0, y0, d0], [s1, y1, d1], thick, colour) {
  const way = new THREE.Vector3(s1 - s0, y1 - y0, d1 - d0)
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()))
  put(builder, f, new THREE.CylinderGeometry(thick, thick * 0.75, way.length(), 6).applyMatrix4(turn), [(s0 + s1) / 2, (y0 + y1) / 2, (d0 + d1) / 2], colour)
}

/** A printed word on a line of the height `h`. `s` is the left end of the line for the reader, and a word longer than `long` is narrower. */
export function write(builder, f, word, [s, y, d], h, long) {
  const width = Math.min(widthOf(word) * h * 0.5, long)
  lettering(builder, f, word, { s: s + width / 2, y: y + h * 0.28, height: h * 0.5, width, weight: 0.17, d, depth: 0, colour: INK, sides: false })
}
