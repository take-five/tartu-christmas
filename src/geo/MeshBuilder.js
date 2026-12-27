import * as THREE from 'three'

const v = new THREE.Vector3()

/** Collects many small parts that share one material into a single draw call. */
export class MeshBuilder {
  position = []
  normal = []
  uv = []
  color = []
  win = []
  surf = []
  index = []
  /** Surface of the next polygons, from city/wallSurfaces.js. */
  surface = 0

  /** Boxes that stand out by less than `thin` metres have only their front. */
  constructor({ windows = false, surfaces = false, thin = 0 } = {}) {
    Object.assign(this, { windows, surfaces, thin })
  }

  /**
   * Flat polygon. It is wound to face `n`. UVs are metres unless given.
   * `extra` is the size, seed and light of a window, or how wet the wall is at each point.
   */
  poly(points, n, colour, uvs, extra) {
    const base = this.position.length / 3
    // All corners count, because two of them can be at the same place, as at the low end of a gable.
    const cross = [0, 0, 0]
    points.forEach((p, i) => {
      const q = points[(i + 1) % points.length]
      for (let k = 0; k < 3; k++) {
        const [l, m] = [(k + 1) % 3, (k + 2) % 3]
        cross[k] += (p[l] - points[0][l]) * (q[m] - points[0][m]) - (p[m] - points[0][m]) * (q[l] - points[0][l])
      }
    })
    const flip = cross[0] * n[0] + cross[1] * n[1] + cross[2] * n[2] < 0
    points.forEach((p, i) => {
      this.position.push(...p)
      this.normal.push(...n)
      this.color.push(...colour)
      if (uvs) this.uv.push(...uvs[i])
      else if (Math.abs(n[1]) > 0.7) this.uv.push(p[0], p[2])
      else {
        const h = Math.hypot(n[0], n[2])
        this.uv.push((p[0] * n[2] - p[2] * n[0]) / h, p[1] / Math.max(0.3, h))
      }
      if (this.windows) this.win.push(...(extra ?? [1, 1, 0, 0]))
      if (this.surfaces) this.surf.push(this.surface, extra?.[i] ?? 0)
    })
    for (let i = 1; i < points.length - 1; i++) {
      if (flip) this.index.push(base, base + i + 1, base + i)
      else this.index.push(base, base + i, base + i + 1)
    }
  }

  /** Like `poly`, for an outline that may have corners that point inwards. */
  concave(points, n, colour) {
    if (points.length < 4) return this.poly(points, n, colour)
    // Projection along the largest axis of the normal keeps the outline from collapsing.
    const [ax, ay, az] = n.map(Math.abs)
    const flat = points.map(([x, y, z]) => (ay >= ax && ay >= az ? new THREE.Vector2(x, z) : ax > az ? new THREE.Vector2(y, z) : new THREE.Vector2(x, y)))
    for (const triangle of THREE.ShapeUtils.triangulateShape(flat, [])) this.poly(triangle.map((i) => points[i]), n, colour)
  }

  /** Box in the local frame of a wall: s along it, y up, d outwards. */
  box(wall, s0, s1, y0, y1, d0, d1, colour, { back = false, bottom = true, topColour = colour } = {}) {
    const p = (s, y, d) => wall.at(s, y, d)
    const { r, n } = wall
    this.poly([p(s0, y0, d1), p(s1, y0, d1), p(s1, y1, d1), p(s0, y1, d1)], [n[0], 0, n[1]], colour)
    if (d1 - d0 < this.thin && !back) return
    this.poly([p(s0, y0, d0), p(s0, y0, d1), p(s0, y1, d1), p(s0, y1, d0)], [-r[0], 0, -r[1]], colour)
    this.poly([p(s1, y0, d0), p(s1, y0, d1), p(s1, y1, d1), p(s1, y1, d0)], [r[0], 0, r[1]], colour)
    this.poly([p(s0, y1, d0), p(s1, y1, d0), p(s1, y1, d1), p(s0, y1, d1)], [0, 1, 0], topColour)
    if (bottom) this.poly([p(s0, y0, d0), p(s1, y0, d0), p(s1, y0, d1), p(s0, y0, d1)], [0, -1, 0], colour)
    if (back) this.poly([p(s0, y0, d0), p(s1, y0, d0), p(s1, y1, d0), p(s0, y1, d0)], [-n[0], 0, -n[1]], colour)
  }

  /** Any three.js geometry, moved by `matrix`. */
  add(geometry, matrix, colour) {
    const base = this.position.length / 3
    const { position, normal, uv } = geometry.attributes
    const normalMatrix = new THREE.Matrix3().getNormalMatrix(matrix)
    for (let i = 0; i < position.count; i++) {
      v.fromBufferAttribute(position, i).applyMatrix4(matrix)
      this.position.push(v.x, v.y, v.z)
      v.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize()
      this.normal.push(v.x, v.y, v.z)
      this.uv.push(uv ? uv.getX(i) : 0, uv ? uv.getY(i) : 0)
      this.color.push(...colour)
      if (this.windows) this.win.push(1, 1, 0, 0)
      if (this.surfaces) this.surf.push(this.surface, 0)
    }
    if (geometry.index) for (const i of geometry.index.array) this.index.push(base + i)
    else for (let i = 0; i < position.count; i++) this.index.push(base + i)
  }

  /** Takes over all parts of another builder of the same kind. */
  append(other) {
    const base = this.position.length / 3
    for (const list of ['position', 'normal', 'uv', 'color', 'win', 'surf']) for (const v of other[list]) this[list].push(v)
    for (const i of other.index) this.index.push(base + i)
  }

  /** Typed arrays that a worker can hand over without a copy. */
  arrays() {
    const part = { position: new Float32Array(this.position), normal: new Float32Array(this.normal), uv: new Float32Array(this.uv), color: new Float32Array(this.color), index: new Uint32Array(this.index) }
    if (this.windows) part.win = new Float32Array(this.win)
    if (this.surfaces) part.surf = new Float32Array(this.surf)
    return part
  }

  geometry() {
    return toGeometry(this.arrays())
  }

  mesh(material, { cast = true, receive = true } = {}) {
    const mesh = new THREE.Mesh(this.geometry(), material)
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    return mesh
  }
}

/** Numbers for each corner. */
export const SIZE = { position: 3, normal: 3, uv: 2, color: 3, win: 4, shape: 2, surf: 2 }

/** Geometry from named typed arrays. */
export function toGeometry({ index, ...attributes }) {
  const g = new THREE.BufferGeometry()
  for (const [name, array] of Object.entries(attributes)) g.setAttribute(name, new THREE.BufferAttribute(array, SIZE[name]))
  if (index) g.setIndex(new THREE.BufferAttribute(index, 1))
  return g
}

/** Local frame of a wall that starts at `a` and runs along unit vector `r`. */
export const wallFrame = (a, r, n, y = 0) => ({ r, n, at: (s, h, d = 0) => [a[0] + r[0] * s + n[0] * d, y + h, a[1] + r[1] * s + n[1] * d] })

const cache = new Map()
/** sRGB hex to a linear [r, g, b]. */
export function rgb(hex) {
  if (!cache.has(hex)) cache.set(hex, new THREE.Color(hex).toArray())
  return cache.get(hex)
}
