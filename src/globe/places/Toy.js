import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'

const place = new THREE.Matrix4()
const turned = new THREE.Quaternion()
const colourOf = (colour) => (typeof colour === 'string' ? rgb(colour) : colour)

/** One moving part of a felt or carved toy, built around its own joint at [0, 0, 0]: x is its left side, y up and z ahead. */
export class Toy {
  builder = new MeshBuilder()

  add(geometry, colour, [x, y, z] = [0, 0, 0], [a, b, c] = [0, 0, 0], size = [1, 1, 1]) {
    this.builder.add(geometry, place.compose(new THREE.Vector3(x, y, z), turned.setFromEuler(new THREE.Euler(a, b, c)), new THREE.Vector3(...size)), colourOf(colour))
    return this
  }

  ball(at, size, colour, turn) {
    return this.add(new THREE.SphereGeometry(1, 20, 14), colour, at, turn, typeof size === 'number' ? [size, size, size] : size)
  }

  /** A turned form from points [radius, height]. */
  lathe(points, colour, at, turn, sides = 28) {
    return this.add(new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides), colour, at, turn)
  }

  /** A round line through points, as a seam, an arm or a tail. */
  tube(points, r, colour, parts = 14) {
    return this.add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), parts, r, 8), colour)
  }

  /** A flat form with a soft edge, cut out of felt: points [x, y]. */
  felt(points, thick, colour, at, turn) {
    const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)))
    return this.add(new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelSize: thick * 0.4, bevelThickness: thick * 0.4, bevelSegments: 2 }), colour, at, turn)
  }

  mesh(material) {
    return this.builder.mesh(material)
  }
}
