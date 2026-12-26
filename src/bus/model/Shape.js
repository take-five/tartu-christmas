import * as THREE from 'three'
import { MeshBuilder } from '../../geo/MeshBuilder.js'

/** What the shader does with a face. The last four are for the detailed cabin, whose colours hold the light of its lamps. tools/bus/models.py has the same numbers. */
export const KIND = { paint: 0, inside: 1, sign: 2, head: 3, tail: 4, snow: 5, lamp: 6, news: 7, blinker: 8, dark: 9, print: 10, matt: 11, gloss: 12, fabric: 13, floor: 14 }
/** How a part moves: a door leaf swings into the bus, and a wheel turns. */
export const MOVE = { none: 0, door: 1, wheel: 2 }

/** Collects the parts of a bus. Each corner has { kind, move, pivot, side }. */
export class Shape extends MeshBuilder {
  part = []
  kind = KIND.paint
  move = [MOVE.none, 0, 0]

  poly(...args) {
    super.poly(...args)
    this.#mark()
  }

  add(...args) {
    super.add(...args)
    this.#mark()
  }

  #mark() {
    while (this.part.length / 4 < this.position.length / 3) this.part.push(this.kind, ...this.move)
  }

  /** Runs `build` with another kind or movement. */
  as({ kind = this.kind, move = this.move }, build) {
    const before = [this.kind, this.move]
    ;[this.kind, this.move] = [kind, move]
    build()
    ;[this.kind, this.move] = before
  }

  /** Box between two corners. `skip` leaves out faces that nobody sees, such as '-y'. */
  block([x0, x1], [y0, y1], [z0, z1], colour, skip = '') {
    const face = (name, points, n) => skip.includes(name) || this.poly(points, n, colour)
    face('+x', [[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], [1, 0, 0])
    face('-x', [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0])
    face('+y', [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], [0, 1, 0])
    face('-y', [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0])
    face('+z', [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1])
    face('-z', [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [0, 0, -1])
  }

  /** Side view [[z, y], ...] of a convex body, drawn out between two x. Its points go clockwise when seen from the right. */
  slab(profile, [x0, x1], colour) {
    for (const [x, n] of [[x0, -1], [x1, 1]]) this.poly(profile.map(([z, y]) => [x, y, z]), [n, 0, 0], colour)
    const [mz, my] = [0, 1].map((k) => profile.reduce((s, p) => s + p[k], 0) / profile.length)
    profile.forEach(([az, ay], i) => {
      const [bz, by] = profile[(i + 1) % profile.length]
      const size = Math.hypot(bz - az, by - ay)
      if (size < 1e-6) return
      let [nz, ny] = [(by - ay) / size, -(bz - az) / size]
      if ((az + bz - 2 * mz) * nz + (ay + by - 2 * my) * ny < 0) [nz, ny] = [-nz, -ny]
      this.poly([[x0, ay, az], [x1, ay, az], [x1, by, bz], [x0, by, bz]], [0, ny, nz], colour)
    })
  }

  /** A round bar along points. */
  bar(points, radius, colour, sides = 6) {
    for (let i = 1; i < points.length; i++) {
      const [a, b] = [points[i - 1], points[i]].map((p) => new THREE.Vector3(...p))
      const way = b.clone().sub(a)
      const matrix = new THREE.Matrix4().compose(a.clone().add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), way.clone().normalize()), new THREE.Vector3(1, 1, 1))
      this.add(new THREE.CylinderGeometry(radius, radius, way.length(), sides, 1, true), matrix, colour)
    }
  }

  /** A curved sheet through `at(u, v)`, with smooth normals that look to the side of `out`. `look(u, v)` returns a colour, or null for no face. */
  sheet(us, vs, at, look, out) {
    const normal = (u, v) => {
      const e = 1e-3
      const d = (p, q) => new THREE.Vector3(...p).sub(new THREE.Vector3(...q))
      const n = d(at(u + e, v), at(u - e, v)).cross(d(at(u, v + e), at(u, v - e))).normalize()
      return n.dot(out) < 0 ? n.negate() : n
    }
    for (let i = 1; i < us.length; i++) for (let k = 1; k < vs.length; k++) {
      const colour = look((us[i] + us[i - 1]) / 2, (vs[k] + vs[k - 1]) / 2)
      if (!colour) continue
      const corners = [[us[i - 1], vs[k - 1]], [us[i], vs[k - 1]], [us[i], vs[k]], [us[i - 1], vs[k]]]
      const from = this.normal.length
      const flat = normal((us[i] + us[i - 1]) / 2, (vs[k] + vs[k - 1]) / 2)
      this.poly(corners.map(([u, v]) => at(u, v)), flat.toArray(), colour)
      corners.forEach(([u, v], c) => normal(u, v).toArray().forEach((value, axis) => (this.normal[from + c * 3 + axis] = value)))
    }
  }

  build() {
    const g = new THREE.BufferGeometry()
    for (const [name, size] of [['position', 3], ['normal', 3], ['color', 3], ['uv', 2], ['part', 4]]) g.setAttribute(name, new THREE.Float32BufferAttribute(this[name], size))
    g.setIndex(this.index)
    return g
  }
}
