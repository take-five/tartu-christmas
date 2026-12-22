import * as THREE from 'three'

/** Faces that meet at a sharper angle than this keep their edge. */
const CREASE = Math.cos((38 * Math.PI) / 180)

/** Value of a line [[z, y], ...] at z. */
export function along(line, z) {
  if (z <= line[0][0]) return line[0][1]
  for (let i = 1; i < line.length; i++) if (z <= line[i][0]) {
    const [[a, p], [b, q]] = [line[i - 1], line[i]]
    return p + ((q - p) * (z - a)) / (b - a)
  }
  return line.at(-1)[1]
}

/**
 * Collects the four-sided faces of a curved body, and adds them to shapes with smooth normals.
 * A face has { corners, out, paint } where `paint(shape)` tells the shape, colour and kind.
 */
export class Skin {
  faces = []

  face(corners, look) {
    const [a, b, c, d] = corners.map((p) => new THREE.Vector3(...p))
    const normal = c.clone().sub(a).cross(d.clone().sub(b))
    if (normal.length() < 1e-7) return
    this.faces.push({ corners, normal, unit: normal.clone().normalize(), look })
  }

  /** Quads between rows of points. `look(i, k)` returns { shape, kind, colour }, or null for a hole. */
  grid(rows, look, flip = false) {
    for (let i = 1; i < rows.length; i++) for (let k = 1; k < rows[i].length; k++) {
      const corners = [rows[i - 1][k - 1], rows[i][k - 1], rows[i][k], rows[i - 1][k]]
      this.face(flip ? corners.reverse() : corners, look(i, k))
    }
  }

  build() {
    const key = (p) => p.map((v) => Math.round(v * 2000)).join()
    const at = new Map()
    for (const face of this.faces) for (const p of new Set(face.corners.map(key))) {
      if (!at.has(p)) at.set(p, [])
      at.get(p).push(face)
    }
    for (const { corners, unit, look } of this.faces) {
      if (!look) continue
      const { shape, kind, colour } = look
      const from = shape.normal.length
      const points = corners.filter((p, i) => key(p) !== key(corners[(i + 1) % corners.length]))
      shape.as({ kind }, () => shape.poly(points, unit.toArray(), colour))
      points.forEach((p, c) => {
        const sum = new THREE.Vector3()
        for (const other of at.get(key(p))) if (other.unit.dot(unit) > CREASE) sum.add(other.normal)
        sum.normalize().toArray().forEach((v, axis) => (shape.normal[from + c * 3 + axis] = v))
      })
    }
  }
}
