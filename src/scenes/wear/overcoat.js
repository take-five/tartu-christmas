import * as THREE from 'three'
import { around, girth, smooth } from './Wearer.js'
import { layer } from './cloth.js'

const TURN = Math.PI * 2
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const clamp = (v) => Math.max(0, Math.min(1, v))

/** Weights of the body points nearest to a place, so that cloth moves like the body below it: up to four of [joint, weight]. */
function jointsNear(points, p, count = 8) {
  const near = []
  for (const q of points) {
    const d = q.at.distanceToSquared(p)
    if (near.length === count && d >= near[count - 1][1]) continue
    let i = near.length
    while (i > 0 && near[i - 1][1] > d) i--
    near.splice(i, 0, [q, d])
    if (near.length > count) near.pop()
  }
  const sum = new Map()
  for (const [q, d] of near) for (const [name, w] of q.bones) sum.set(name, (sum.get(name) ?? 0) + w / (d + 1e-3))
  const four = [...sum].sort((a, b) => b[1] - a[1]).slice(0, 4)
  const total = four.reduce((all, [, w]) => all + w, 0)
  return four.map(([name, w]) => [name, w / total])
}

/** A woven belt over the coat, with its two ends on the left hip. */
export function addBelt(outfit, wearer, { height, radii }) {
  const points = wearer.body.filter((b) => !b.isArm && Math.abs(b.p.y - height) < 0.12).map((b) => ({ ...b, at: b.p }))
  const bonesAt = (p) => jointsNear(points, p, 4).map(([name, w]) => [outfit.bodyBone(wearer, name), w])
  outfit.sheet(4, 41, (i, k) => {
    const angle = (k / 40) * TURN
    const r = around(radii, angle) + [0.004, 0.012, 0.012, 0.004][i]
    const p = new THREE.Vector3(Math.sin(angle) * r, height + [-0.026, -0.024, 0.024, 0.026][i], Math.cos(angle) * r)
    return { p: p.toArray(), bones: bonesAt(p), motif: [(angle / TURN) * 9, [0.02, 0.05, 0.95, 0.98][i], layer('belt')] }
  })
  for (const [angle, length] of [[0.72, 0.36], [0.86, 0.3]]) {
    const r = around(radii, angle) + 0.02
    const bones = [[outfit.bodyBone(wearer, 'Pelvis'), 0.6], [outfit.bodyBone(wearer, 'LThigh'), 0.4]]
    outfit.sheet(5, 2, (i, k) => {
      const a = angle + (k - 0.5) * 0.24
      const out = r + 0.03 * (i / 4)
      return { p: [Math.sin(a) * out, height - 0.02 - (i / 4) * length, Math.cos(a) * out], bones, motif: [(i / 4) * length * 7, 0.02 + k * 0.96, layer('belt')] }
    })
  }
}

const WRAP = { rows: 15, columns: 49 }

/**
 * The large woollen wrap that women of south Estonia wore over the shoulders. It covers the upper arms, crosses at the
 * front and is lowest at the back. The form is made around the standing person, because nobody holds the arms out in it.
 */
export function addWrap(outfit, wearer, { colour = '#ffffff', bottom = [1.0, 0.8] } = {}) {
  const { eye } = wearer.person.character
  const size = eye / 1.612
  const covered = wearer.body.filter((b) => b.part === 'coat')
  const skinned = new THREE.Vector3()
  const posed = () => covered.map((b) => {
    const at = new THREE.Vector3()
    for (const [name, w] of b.bones) at.addScaledVector(skinned.copy(b.p).applyMatrix4(wearer.pose(name)), w)
    return { at, bones: b.bones, isArm: b.isArm }
  })
  // The arms swing below the wrap, so it is made around several moments of the step. It moves with the body, and not with the arms.
  const { motion, character } = wearer.person
  const { time } = motion
  const moments = [0, 1, 2, 3].flatMap((k) => {
    motion.time = (character.clips[motion.clip].duration * k) / 4
    wearer.follow()
    return posed()
  })
  motion.time = time
  wearer.follow()
  const points = posed().filter((b) => !b.isArm)
  const neck = wearer.joint('Neck')
  const axis = { x: neck.x, z: neck.z + 0.02 }
  const shelf = 0.035
  const shoulder = neck.y - 0.12 * size
  const heights = Array.from({ length: 24 }, (_, i) => neck.y + 0.06 - i * shelf)
  // Cloth hangs straight down from the widest place above it.
  let widest = new Float32Array(32)
  const rings = heights.map((y) => {
    const here = moments.filter((b) => Math.abs(b.at.y - y) < shelf * 0.6).map((b) => b.at)
    const raw = here.length ? girth(here, axis, 32) : widest
    // The arms are narrow in this ring, so their neighbours take their distance before the ring gets smooth.
    const ring = smooth(y > shoulder ? raw : raw.map((r, i) => Math.max(raw.at(i - 1), r, raw[(i + 1) % raw.length])))
    return (widest = widest.map((r, i) => Math.max(ring[i], r - 0.004)))
  })
  const radius = (angle, y) => {
    const f = Math.max(0, Math.min(rings.length - 1.001, (heights[0] - y) / shelf))
    const i = Math.floor(f)
    return mix(around(rings[i], angle), around(rings[i + 1], angle), f - i)
  }
  const back = (angle) => (1 - Math.cos(angle)) / 2
  const spot = (angle, t) => {
    const front = ease(clamp(1 - Math.abs(Math.atan2(Math.sin(angle), Math.cos(angle))) / 0.85))
    const top = neck.y + 0.045 - 0.12 * front
    const low = mix(bottom[0], bottom[1], ease(back(angle))) * size
    const y = mix(top, low, t)
    const fold = 0.007 * t * Math.sin(angle * 13 + 2 * Math.sin(angle * 2)) + 0.01 * Math.sin(t * Math.PI) * front
    const r = radius(angle, y) + 0.02 + fold - (t === 0 ? 0.03 : 0)
    return new THREE.Vector3(axis.x + Math.sin(angle) * r, y, axis.z + Math.cos(angle) * r)
  }
  const m = new THREE.Matrix4()
  const toRest = (at) => {
    const joints = jointsNear(points, at)
    m.elements.fill(0)
    for (const [name, w] of joints) wearer.pose(name).elements.forEach((v, i) => { m.elements[i] += v * w })
    return { p: at.clone().applyMatrix4(m.invert()).toArray(), bones: joints.map(([name, w]) => [outfit.bodyBone(wearer, name), w]) }
  }
  const { rows, columns } = WRAP
  const length = 0.62
  outfit.sheet(rows, columns, (i, k) => {
    const angle = (k / (columns - 1)) * TURN + 0.12
    const t = i / (rows - 1)
    return { ...toRest(spot(angle, t)), colour, motif: [(angle / TURN) * 7, clamp((1 - t) * length / 0.2) * 0.98, layer('border')] }
  })
  // The upper corner of the wrap lies over the lower one from the left shoulder to the right hip.
  outfit.sheet(2, 9, (i, k) => {
    const t = mix(0.02, 1, k / 8)
    const at = spot(mix(0.42, -0.34, t) + i * 0.05, t)
    at.z += 0.006 + i * 0.002
    return { ...toRest(at), colour: '#b3ab9a', motif: [t * 3, 0.95, layer('border')] }
  })
  outfit.sheet(2, columns * 2 - 1, (i, k) => {
    const angle = (k / (columns * 2 - 2)) * TURN + 0.12
    const at = spot(angle, 1)
    const rest = toRest(at)
    rest.p[1] -= i * 0.055
    return { ...rest, colour, motif: [(angle / TURN) * 12, i, layer('fringe')] }
  })
  const pin = spot(0.02, 0.16)
  const { p, bones } = toRest(pin)
  outfit.shape(new THREE.ConeGeometry(0.042, 0.022, 20, 2).rotateX(Math.PI / 2 - 0.25).translate(p[0], p[1], p[2] + 0.018), { bones, colour: '#b9bcc2', shine: 0.95 })
}
