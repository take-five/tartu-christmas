import * as THREE from 'three'

const PARTS = 6
const DOWN = new THREE.Vector3(0, -1, 0)
const STEP = 1 / 60
/** Metres per second squared. Less than on earth, because felt in a toy world is light. */
const WEIGHT = 8
/** The air holds the scarf behind the back, with this many metres per second squared, so that it does not lie on the face after a turn. */
const BEHIND = 6
/** The farthest that a point moves in one step beside the way of the neck, in metres. A push by the body gave jumps of 0.4 m. */
const FASTEST = 0.05
const [way, start, ahead] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]

/** The free end of a scarf. It hangs from the neck, trails behind the skater and swings on after each turn. */
export class Scarf {
  /** `anchor` is an object at the neck. `body` is an upright { x, z, radius } that the scarf does not enter. */
  constructor(puppet, anchor, { length = 1.1, body }) {
    this.part = length / PARTS
    Object.assign(this, { anchor, body })
    this.bones = Array.from({ length: PARTS + 1 }, (_, k) => puppet.bone(null, [0, 0, 0], -k * this.part))
    this.points = this.bones.map(() => ({ now: new THREE.Vector3(), before: new THREE.Vector3() }))
    this.rest = 0
    this.isNew = true
  }

  /** The cloth is drawn hanging down from 0. */
  along(puppet) {
    return puppet.along(this.bones, (p) => -p.y / this.part)
  }

  update(dt) {
    this.anchor.getWorldPosition(start)
    this.anchor.getWorldDirection(ahead)
    if (this.isNew) this.points.forEach(({ now, before }, k) => before.copy(now.copy(start).addScaledVector(DOWN, k * this.part)))
    this.isNew = false
    this.rest = Math.min(this.rest + dt, STEP * 4)
    for (; this.rest >= STEP; this.rest -= STEP) this.step()
    this.points.forEach(({ now }, k) => {
      const bone = this.bones[k]
      bone.position.copy(k ? now : start)
      const [a, b] = k < PARTS ? [now, this.points[k + 1].now] : [this.points[k - 1].now, now]
      bone.quaternion.setFromUnitVectors(DOWN, way.subVectors(b, a).normalize())
    })
  }

  step() {
    const { points, part, body } = this
    points.forEach(({ now, before }, k) => {
      if (!k) return void before.copy(now.copy(start))
      way.subVectors(now, before).multiplyScalar(0.965).clampLength(0, FASTEST)
      before.copy(now)
      now.add(way)
      now.y -= WEIGHT * STEP * STEP
      now.x -= ahead.x * BEHIND * STEP * STEP
      now.z -= ahead.z * BEHIND * STEP * STEP
    })
    for (let round = 0; round < 3; round++) for (let k = 1; k < points.length; k++) {
      const { now } = points[k]
      way.subVectors(now, points[k - 1].now)
      const d = way.length() || 1
      now.addScaledVector(way, (part - d) / d)
      const [dx, dz] = [now.x - body.x, now.z - body.z]
      const r = Math.hypot(dx, dz)
      // The head is wider than the body. The width grows over some height, because a sudden change throws the scarf.
      const least = body.radius * (1 + 0.5 * Math.min(1, Math.max(0, (now.y - start.y) / 0.25)))
      if (r < least && r > 1e-5) {
        now.x = body.x + (dx / r) * least
        now.z = body.z + (dz / r) * least
      }
      now.y = Math.max(0.06, now.y)
    }
    // Pushes must not become speed.
    for (const { now, before } of points.slice(1)) {
      const moved = way.subVectors(now, before).length()
      if (moved > FASTEST * 2) now.copy(before).addScaledVector(way, (FASTEST * 2) / moved)
    }
  }
}
