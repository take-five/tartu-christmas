import * as THREE from 'three'

const STEP = 0.05
/** The direction comes from this many metres before and after a place, because a person behind a ball swings far out at a sharp turn. */
const AROUND = 0.6

/** A smooth way through points [right, ahead] on the ground, in metres. */
export class Path {
  constructor(points) {
    const curve = new THREE.CatmullRomCurve3(points.map(([right, ahead]) => new THREE.Vector3(right, 0, ahead)), false, 'centripetal')
    this.length = curve.getLength()
    const count = Math.ceil(this.length / STEP)
    this.points = curve.getSpacedPoints(count)
    this.step = this.length / count
  }

  /** Before the start and after the end the way goes on straight. */
  #point(s) {
    const { points, step, length } = this
    if (s >= 0 && s <= length) {
      const f = s / step
      const i = Math.min(points.length - 2, Math.floor(f))
      return points[i].clone().lerp(points[i + 1], f - i)
    }
    const [end, near] = s < 0 ? [points[0], points[4]] : [points.at(-1), points.at(-5)]
    return end.clone().addScaledVector(end.clone().sub(near).normalize(), s < 0 ? -s : s - length)
  }

  /** The place and the direction at a distance: { at: [right, ahead], way: [right, ahead] }. */
  at(s) {
    const here = Math.max(0, Math.min(this.length, s))
    const at = this.#point(here)
    const [c, d] = [this.#point(here - AROUND), this.#point(here + AROUND)]
    const size = Math.hypot(d.x - c.x, d.z - c.z)
    return { at: [at.x, at.z], way: [(d.x - c.x) / size, (d.z - c.z) / size] }
  }
}
