import * as THREE from 'three'
import { REACH } from '../../people/material.js'
import { SLIDE, TROMBONE, TRUMPET, heldAt } from '../../people/brassGestures.js'

const [BRASS, WORN, SILVER, PEARL] = ['#dcb35c', '#b98f45', '#c9ccd0', '#e9e4da']
const [POLISHED, DULL] = [1, 0.8]
const vec = (...p) => new THREE.Vector3(...p)

/** A way through points that a tube follows from one to the next. So a straight part has no more rings than its two ends. */
class Way extends THREE.Curve {
  constructor(points) {
    super()
    this.points = points
  }

  #index(share) {
    return Math.round(share * (this.points.length - 1))
  }

  getPointAt(share, target = new THREE.Vector3()) {
    return target.copy(this.points[this.#index(share)])
  }

  getTangentAt(share, target = new THREE.Vector3()) {
    const { points } = this
    const i = this.#index(share)
    return target.subVectors(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]).normalize()
  }
}

const tube = (points, radius, around = 10) => new THREE.TubeGeometry(new Way(points), points.length - 1, radius, around)
/** Half a circle at the end of two tubes, from one to the other. `ahead` is 1 when it opens backwards and -1 when it opens ahead. */
const half = (from, to, ahead, count = 8) => {
  const middle = from.clone().add(to).divideScalar(2)
  const radius = from.distanceTo(to) / 2
  return Array.from({ length: count + 1 }, (_, i) => {
    const a = (i / count) * Math.PI
    return middle.clone().add(from.clone().sub(middle).multiplyScalar(Math.cos(a))).add(vec(0, 0, ahead * radius * Math.sin(a)))
  })
}
const rod = (from, to, radius, around = 8) => tube([from, to], radius, around)
/** A round shape along +z from [z, radius] pairs. */
const turned = (profile, at, around = 24) => new THREE.LatheGeometry(profile.map(([z, r]) => new THREE.Vector2(r, z)), around).rotateX(Math.PI / 2).translate(at.x, at.y, at.z)
const upright = (x, z, [low, high], radius) => new THREE.CylinderGeometry(radius, radius, high - low, 12).translate(x, (low + high) / 2, z)

const MOUTHPIECE = [[0.006, 0.003], [0.001, 0.0085], [0, 0.0115], [0.002, 0.0135], [0.007, 0.0132], [0.02, 0.0095], [0.028, 0.0052], [0.085, 0.0056]]

function trumpetParts(add) {
  // The bell is on the left of the valves, and the tube from the lips on the right.
  const [LOW, BELL, VALVE] = [-0.058, 0.044, 0.022]
  add(turned(MOUTHPIECE, vec(0, 0, 0), 16), SILVER)
  add(rod(vec(0, 0, 0.066), vec(0, 0, 0.1), 0.0078), SILVER)
  add(tube([vec(0, 0, 0.08), vec(0, 0, 0.24), ...half(vec(0, 0, 0.375), vec(0, LOW, 0.375), 1), vec(0, LOW, 0.33), vec(0.006, LOW, 0.27)], 0.0058), BRASS)
  add(rod(vec(0, 0, 0.3), vec(0, 0, 0.345), 0.0072), SILVER)
  add(rod(vec(0, LOW, 0.31), vec(0, LOW, 0.345), 0.0072), SILVER)
  for (const z of [0.208, 0.233, 0.258]) {
    add(upright(VALVE, z, [-0.1, 0.018], 0.0105), BRASS)
    for (const y of [-0.105, 0.014]) add(upright(VALVE, z, [y, y + 0.011], 0.0122), SILVER)
    add(upright(VALVE, z, [0.02, 0.042], 0.0028), SILVER)
    add(upright(VALVE, z, [0.041, 0.045], 0.0085), PEARL, 0.5)
  }
  add(tube([vec(VALVE, LOW, 0.208), vec(BELL, LOW, 0.18), vec(BELL, LOW, 0.15), ...half(vec(BELL, LOW, 0.135), vec(BELL, 0, 0.135), -1), vec(BELL, 0, 0.16)], 0.0062), BRASS)
  add(turned([[0.13, 0.0062], [0.24, 0.0078], [0.32, 0.0105], [0.37, 0.0145], [0.41, 0.0205], [0.44, 0.03], [0.46, 0.0415], [0.47, 0.052], [0.476, 0.0605], [0.478, 0.0615], [0.4765, 0.0625]], vec(BELL, 0, 0), 32), BRASS)
  // The slides of the first and the third valve.
  add(tube([vec(VALVE, -0.03, 0.262), ...half(vec(VALVE, -0.03, 0.335), vec(VALVE, -0.056, 0.335), 1), vec(VALVE, -0.056, 0.262)], 0.0052, 8), BRASS)
  add(tube([vec(VALVE, -0.022, 0.204), ...half(vec(VALVE, -0.022, 0.165), vec(VALVE, -0.044, 0.165), -1), vec(VALVE, -0.044, 0.204)], 0.0052, 8), BRASS)
  for (const z of [0.16, 0.355]) add(rod(vec(0, 0, z), vec(BELL, 0, z), 0.0028, 6), WORN, DULL)
}

/** The two tubes of the slide, the second one beside the neck of the player, and the bell above the left shoulder. */
const [INNER, OUTER, BELL] = [vec(0, 0, 0), vec(0.086, -0.03, 0), vec(0.196, 0.075, 0)]
const on = (line, z) => line.clone().setZ(z)

function tromboneParts(add) {
  add(turned(MOUTHPIECE.map(([z, r]) => [z, r * 1.1]), INNER, 16), SILVER)
  for (const line of [INNER, OUTER]) {
    add(rod(on(line, 0.06), on(line, 0.68), 0.0062), SILVER)
    add(rod(on(line, 0.05), on(line, 0.115), 0.0092), BRASS)
  }
  for (const z of [0.066, 0.086]) add(rod(on(INNER, z), on(OUTER, z), 0.004, 6), SILVER)
  add(tube([on(OUTER, 0.06), on(OUTER, -0.06), ...half(on(OUTER, -0.17), on(BELL, -0.17), -1, 12), on(BELL, -0.1)], 0.0085, 12), BRASS)
  for (const line of [OUTER, BELL]) add(rod(on(line, -0.16), on(line, -0.11), 0.0103, 12), SILVER)
  add(turned([[-0.12, 0.0088], [0.05, 0.0115], [0.17, 0.0165], [0.25, 0.0235], [0.3, 0.0325], [0.335, 0.0455], [0.355, 0.061], [0.368, 0.08], [0.376, 0.1], [0.378, 0.1035], [0.3755, 0.105]], BELL, 40), BRASS)
  for (const z of [-0.09, 0.045]) add(rod(on(OUTER, z), on(BELL, z), 0.004, 6), WORN, DULL)
}

/** The part that the right hand moves. Its hand is at z = 0. */
function slideParts(add) {
  for (const line of [INNER, OUTER]) add(rod(on(line, -0.045), on(line, -0.02), 0.0092), SILVER)
  add(tube([on(INNER, -0.045), on(INNER, 0.25), ...half(on(INNER, 0.52), on(OUTER, 0.52), 1), on(OUTER, 0.25), on(OUTER, -0.045)], 0.0077), BRASS)
  for (const z of [-0.012, 0.012]) add(rod(on(INNER, z), on(OUTER, z), 0.0042, 6), SILVER)
}

/** The two lips meet where at least this many points of the face share one place, within a distance in metres. */
const [MEET, SAME] = [5, 0.0022]

/** The height and the front of the line between the lips. The faces differ by about one centimetre. */
function lipsOf({ person: { character: { levels: [close], skeleton } }, joints }) {
  const { position, part } = close.attributes
  const { origin } = joints[skeleton.names.find((name) => name.endsWith('Upperlip'))]
  const points = []
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v * REACH)
    if (part.getX(i) === 0 && Math.abs(x) < 0.007 && y > origin.y - 0.013 && y < origin.y + 0.002) points.push({ y, z })
  }
  // The teeth and the tongue have such places too, but behind the lips.
  const shared = points.filter((p) => points.filter((q) => Math.hypot(p.y - q.y, p.z - q.z) < SAME).length > MEET)
  const { y, z } = shared.reduce((front, p) => (p.z > front.z ? p : front), { y: origin.y - 0.005, z: 0 })
  return vec(0, y, z)
}

/**
 * Places an instrument in each frame: at the lips while its player plays, and in the left hand otherwise. `raised` of the person is 1 at the lips and 0 in a short rest, and
 * `force` the loudness, see stories/BrassStory.js. Returns a function that gives its matrix.
 */
function follow(wearer, kind, plays) {
  const { person } = wearer
  const lips = lipsOf(wearer)
  const body = new THREE.Quaternion()
  const [hand, atLips, matrix, one] = [vec(), vec(), new THREE.Matrix4(), vec(1, 1, 1)]
  return () => {
    const { clip, from, fade } = person.motion
    const { raised = 0, force = 0 } = person
    const share = (clip === plays ? fade : 0) + (from === plays ? 1 - fade : 0)
    const smooth = share * share * (3 - 2 * share)
    const { turn } = heldAt(kind, raised, force)
    body.setFromAxisAngle(vec(0, 1, 0), person.heading)
    const way = kind.rest.turn.clone().slerp(turn, smooth).premultiply(body)
    hand.set(...kind.hands.L).applyQuaternion(way)
    const place = wearer.grip('L').sub(hand)
    atLips.copy(lips).applyMatrix4(wearer.pose('Head')).applyMatrix4(wearer.place)
    // Near the end of the way up the lips take over from the hand.
    place.lerp(atLips, Math.max(0, smooth * 3 - 2) * Math.max(0, raised * 3 - 2))
    return matrix.compose(place, way, one)
  }
}

const adder = (outfit, bone) => (geometry, colour, shine = POLISHED) => outfit.shape(geometry, { bones: [[bone, 1]], colour, shine, isSmooth: true })

/** A trumpet in both hands. */
export function addTrumpet(outfit, wearer) {
  const bone = outfit.bone()
  trumpetParts(adder(outfit, bone))
  const place = follow(wearer, TRUMPET, 'pose-trumpet')
  outfit.each(() => outfit.matrixOf(bone).copy(place()))
}

/** A trombone. The right hand moves its slide, so the slide is always where the hand is. */
export function addTrombone(outfit, wearer) {
  const [bone, slide] = [outfit.bone(), outfit.bone()]
  tromboneParts(adder(outfit, bone))
  slideParts(adder(outfit, slide))
  const place = follow(wearer, TROMBONE, 'pose-trombone')
  const back = new THREE.Matrix4()
  const first = TROMBONE.hands.R[2]
  outfit.each(() => {
    const matrix = outfit.matrixOf(bone).copy(place())
    const { z } = wearer.grip('R').applyMatrix4(back.copy(matrix).invert())
    outfit.matrixOf(slide).copy(matrix).multiply(back.makeTranslation(0, 0, Math.max(first, Math.min(first + SLIDE, z))))
  })
}
