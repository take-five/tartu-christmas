import * as THREE from 'three'
import { around, girth, smooth } from './Wearer.js'
import { layer } from './cloth.js'

const TURN = Math.PI * 2
const mix = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const onHead = ({ part }) => part === 'skin' || part === 'hair'

/** The points of the head without the neck. `hair` tells whether loose hair counts. */
function skull(wearer, hair) {
  const { y } = wearer.joints.Head.origin
  return wearer.body.filter((b) => onHead(b) && (hair || b.part === 'skin') && b.p.y > y && b.bones.some(([name, w]) => name === 'Head' && w > 0.5)).map(({ p }) => p)
}

const onHat = ({ part }) => part === 'hat'
/** The cloth of a knitted hat is this much farther out than short hair, in metres. */
const KNIT = 0.013

/**
 * The head of a model whose own hat is part of the head, because there is no head below it. The hat gives its form:
 * { centre, top, lowest(angle), radius(angle, y) }, where `lowest` is the height at which the skin ends.
 */
function headBelowHat(wearer) {
  const points = wearer.body.filter(onHat).map(({ p }) => p)
  const top = wearer.person.character.eye + 0.1
  const centre = { x: 0, z: (Math.min(...points.map((p) => p.z)) + Math.max(...points.map((p) => p.z))) / 2 }
  const lowest = smooth(Array.from({ length: 24 }, (_, i) => {
    const angle = (i / 24) * TURN
    return Math.min(top - 0.03, ...points.filter((p) => Math.cos(Math.atan2(p.x - centre.x, p.z - centre.z) - angle) > 0.95).map((p) => p.y))
  }))
  const count = 8
  const rings = Array.from({ length: count }, (_, i) => {
    const y = mix(Math.min(...lowest), top, i / (count - 1))
    return { y, radii: smooth(girth(points.filter((p) => Math.abs(p.y - y) < 0.022), centre), 2) }
  })
  const at = (y) => rings.reduce((best, r) => (Math.abs(r.y - y) < Math.abs(best.y - y) ? r : best)).radii
  return { centre, top, lowest: (angle) => around(lowest, angle), radius: (angle, y) => around(at(y), angle) - KNIT }
}

const HAIR = { rows: 8, columns: 37 }

/** Short hair for a model with its own hat. The hair fills the place of the hat. Another hat has to cover its top. */
export function addShortHair(outfit, wearer, colour) {
  const { rows, columns } = HAIR
  const { centre, top, lowest, radius } = headBelowHat(wearer)
  const bones = [[outfit.bodyBone(wearer, 'Head'), 1]]
  outfit.sheet(rows, columns, (i, k) => {
    const angle = (k / (columns - 1)) * TURN
    const t = i / (rows - 1)
    // At the back the hair goes into the collar, because the model has no neck behind its scarf.
    const y = mix(lowest(angle) - 0.012 - 0.028 * ease((1 - Math.cos(angle)) / 2), top, t)
    // The ends of the hair lie on the skin.
    const r = radius(angle, y) - (i ? 0 : 0.006)
    return { p: [centre.x + Math.sin(angle) * r, y, centre.z + Math.cos(angle) * r], bones, colour, shine: 0.15, motif: [(angle / TURN) * 4, 0.02 + 0.96 * t, layer('hair')] }
  })
}

/** The ring of the head at the height where a hat sits, with its middle: { x, z, radii, top }. */
export function hatRing(wearer, above, { hair = true, height = 0.03 } = {}) {
  const bare = skull(wearer, hair)
  // A model with its own hat has no head below it.
  const knit = wearer.body.filter(onHat).map(({ p }) => new THREE.Vector3(p.x * 0.88, p.y - KNIT, p.z * 0.88))
  const points = knit.length ? [...bare, ...knit] : bare
  const base = wearer.person.character.eye + above
  const band = points.filter((p) => Math.abs(p.y - base) < height)
  const [low, high] = [Math.min(...band.map((p) => p.z)), Math.max(...band.map((p) => p.z))]
  const centre = { x: 0, z: (low + high) / 2 }
  return { ...centre, base, radii: smooth(girth(band, centre, 24), 3), top: Math.max(...points.map((p) => p.y)) }
}

/** Rings of a hat around the head: rows of [height above the band, metres outside the head, colour, shine]. */
function lathe(outfit, wearer, ring, rows, { points = 33, tilt = 0, pattern = 'wool' } = {}) {
  const head = [[outfit.bodyBone(wearer, 'Head'), 1]]
  outfit.sheet(rows.length, points, (i, k) => {
    const [up, out, colour, shine = 0] = rows[i]
    const angle = (k / (points - 1)) * TURN
    // A closed top is a ring with a share of the size instead of a distance.
    const r = Array.isArray(out) ? around(ring.radii, angle) * out[0] + (out[1] ?? 0) : around(ring.radii, angle) + out
    const z = Math.cos(angle) * r
    return { p: [ring.x + Math.sin(angle) * r, ring.base + up + z * tilt, ring.z + z], bones: head, colour, shine, motif: [(angle / TURN) * 5, up * 8, layer(pattern)] }
  })
}

/**
 * A student cap: a flat crown that is a little wider than its band, two stripes on the band, and a black peak.
 * The form is that of a cap from Tartu in the museum of the University of Helsinki. The colours are invented.
 */
export function addStudentCap(outfit, wearer, { crown, stripes: [upper, lower], piping }) {
  const ring = hatRing(wearer, 0.062)
  const tilt = 0.1
  const high = Math.max(0.082, ring.top - ring.base + 0.012)
  const [band, edge] = [0.034, high - 0.016]
  lathe(outfit, wearer, ring, [
    [0, 0.004, lower], [0, 0.01, lower], [band / 2, 0.011, lower], [band / 2, 0.0112, upper], [band, 0.012, upper],
    [band, 0.0125, crown], [mix(band, edge, 0.5), 0.019, crown], [edge - 0.004, 0.022, crown], [edge - 0.002, 0.0245, piping], [edge + 0.002, 0.0245, piping],
    [edge + 0.003, 0.022, crown], [high - 0.003, [0.9, 0.012], crown], [high, [0.55, 0.004], crown], [high - 0.004, [0.02], crown],
  ], { tilt })
  const head = [[outfit.bodyBone(wearer, 'Head'), 1]]
  const half = 1.12
  for (const [lift, colour] of [[0, '#0c0c0f'], [-0.003, '#1c1a1a']]) outfit.sheet(5, 21, (i, k) => {
    const share = (k / 20) * 2 - 1
    const angle = share * half
    const out = i / 4
    const length = 0.052 * Math.sqrt(Math.max(0, 1 - share ** 2))
    const r = around(ring.radii, angle) + 0.007 + out * length
    const z = Math.cos(angle) * r
    return { p: [ring.x + Math.sin(angle) * r, ring.base + 0.004 + lift + z * tilt - out ** 1.3 * length * 0.62, ring.z + z], bones: head, colour, shine: 0.6 }
  })
}

/** An oval around the head at the height of a stiff hat, in the form of hatRing(). */
function ovalRing(wearer, above) {
  const base = wearer.person.character.eye + above
  const heights = [-0.02, 0, 0.02].map((up) => base + up)
  let band = skull(wearer, true).filter((p) => p.y > heights[0] && p.y < heights[2])
  let top = Math.max(...skull(wearer, true).map((p) => p.y))
  if (wearer.body.some(onHat)) {
    const head = headBelowHat(wearer)
    top = head.top
    band = heights.flatMap((y) => Array.from({ length: 24 }, (_, i) => {
      const angle = (i / 24) * TURN
      const r = head.radius(angle, y)
      return new THREE.Vector3(Math.sin(angle) * r, y, head.centre.z + Math.cos(angle) * r)
    }))
  }
  const [low, high] = [Math.min(...band.map((p) => p.z)), Math.max(...band.map((p) => p.z))]
  const z = (low + high) / 2
  const [wide, deep] = [Math.max(...band.map((p) => Math.abs(p.x))), (high - low) / 2]
  const share = Math.max(...band.map((p) => Math.hypot(p.x / wide, (p.z - z) / deep)))
  const radii = Array.from({ length: 24 }, (_, i) => share / Math.hypot(Math.sin((i / 24) * TURN) / wide, Math.cos((i / 24) * TURN) / deep))
  return { x: 0, z, base, radii, top }
}

/** A stiff black felt hat with a brim, as on the men of Nõo on rahvaroivad.ee. */
export function addFeltHat(outfit, wearer, { colour = '#17171a', ribbon = '#050506' } = {}) {
  const ring = ovalRing(wearer, 0.056)
  const high = Math.max(0.115, ring.top - ring.base + 0.02)
  lathe(outfit, wearer, ring, [
    [0.004, 0.001, colour], [-0.004, 0.02, colour], [-0.004, 0.045, colour], [0.004, 0.062, colour], [0.011, 0.0635, colour], [0.007, 0.045, colour], [0.004, 0.022, colour], [0.007, 0.0095, colour],
    [0.008, 0.01, ribbon], [0.036, 0.0095, ribbon], [0.037, 0.0075, colour], [high * 0.6, 0.004, colour], [high - 0.012, 0.004, colour], [high - 0.003, [0.94, 0.002], colour], [high, [0.7], colour], [high - 0.005, [0.02], colour],
  ], { tilt: 0.09, points: 37 })
}

const COIF = { rows: 13, columns: 41 }
/** The axis of the coif goes out of the back of the head and a little up. */
const BACK = new THREE.Vector3(0, 0.3, -1).normalize()

/** The white linen coif of a married woman, with lace on the forehead and silk ribbons at the back. It covers the hair and the ears. */
export function addCoif(outfit, wearer, { ribbon = '#c8812a' } = {}) {
  const points = skull(wearer, false)
  const { eye } = wearer.person.character
  const upper = points.filter((p) => p.y > eye - 0.02)
  const box = new THREE.Box3().setFromPoints(upper)
  const centre = new THREE.Vector3(0, eye + 0.02, (box.min.z + box.max.z) / 2)
  const rays = points.map((p) => p.clone().sub(centre)).map((v) => ({ r: v.length(), d: v.normalize() }))
  const reach = (d) => {
    // A mean that the outer points decide, or the hair comes through.
    let [sum, weight] = [0, 0]
    for (const q of rays) {
      const w = Math.max(0, q.d.dot(d) - 0.94) * q.r ** 24
      sum += w * q.r
      weight += w
    }
    return weight ? sum / weight : 0.1
  }
  const side = new THREE.Vector3(1, 0, 0)
  const up = new THREE.Vector3().crossVectors(BACK, side).negate()
  if (up.y < 0) up.negate()
  const head = [[outfit.bodyBone(wearer, 'Head'), 1]]
  const d = new THREE.Vector3()
  const place = (angle, away, lift) => {
    d.copy(BACK).multiplyScalar(Math.cos(away)).addScaledVector(up, Math.sin(away) * Math.cos(angle)).addScaledVector(side, Math.sin(away) * Math.sin(angle)).normalize()
    return d.clone().multiplyScalar(reach(d) + lift).add(centre)
  }
  // The edge lies on the forehead, runs in front of the ears and ends at the nape.
  const edgeAt = (angle) => mix(0.98, 1.74, ease(Math.min(1, Math.max(0, (Math.cos(angle) + 1) / 1.35))))
  outfit.sheet(COIF.rows, COIF.columns, (i, k) => {
    const angle = (k / (COIF.columns - 1)) * TURN
    const t = i / (COIF.rows - 1)
    // The linen stands off the back of the head, where the hair is.
    const lift = 0.009 + 0.03 * Math.cos(t * 1.5) ** 2 + 0.0025 * Math.sin(angle * 9) * (1 - t) - (t > 0.97 ? 0.004 : 0)
    const p = place(angle, edgeAt(angle) * t, lift)
    return { p: p.toArray(), bones: head, colour: t > 0.88 ? '#f4f0e6' : '#dcd8ce', motif: [p.x / 0.12, p.y / 0.12, layer('wool')] }
  })
  // The seam of the lace.
  outfit.sheet(2, COIF.columns, (i, k) => {
    const angle = mix(-1.9, 1.9, k / (COIF.columns - 1))
    const p = place(angle, edgeAt(angle) * (0.9 + i * 0.025), 0.0125)
    return { p: p.toArray(), bones: head, colour: '#a9a498' }
  })
  const knot = place(Math.PI, 0.5, 0.03)
  const spine = [[outfit.bodyBone(wearer, 'Spine2'), 1]]
  for (const [s, length] of [[-1, 0.17], [1, 0.14]]) outfit.sheet(7, 3, (i, k) => {
    const t = i / 6
    const x = s * (0.012 + 0.03 * t) + (k - 1) * 0.021
    return { p: [knot.x + x, knot.y - t * length, knot.z - 0.012 - 0.045 * t - 0.006 * Math.sin(t * 7 + s)], bones: [[head[0][0], 1 - t * 0.7], [spine[0][0], t * 0.7]], colour: ribbon, shine: 0.35 }
  })
  for (const s of [-1, 1]) outfit.shape(new THREE.SphereGeometry(1, 10, 7).scale(0.034, 0.02, 0.011).rotateZ(s * 0.35).translate(knot.x + s * 0.03, knot.y + 0.004, knot.z - 0.014), { bones: head, colour: ribbon, shine: 0.35 })
}
