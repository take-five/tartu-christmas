import * as THREE from 'three'
import { VIOLIN } from '../../people/musicGestures.js'

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)
const ADULT_EYE = 1.65
const PLAYS = /violin(Nod)?$/
/** Directions of the violin and the bow in the frame of a person who rests: along to the scroll, out of the strings, and along the bow. */
const REST = { along: [0.12, 0.96, 0.26], up: [0.1, -0.27, 0.96], bow: [-0.1, -0.86, 0.5] }
const [VARNISH, DARK, EBONY, PALE] = ['#8a3d17', '#5f2710', '#141113', '#d9b98a']
/** The body of a violin of the usual size: half of its width at a distance from the chin end. In metres. */
const OUTLINE = [[0, 0], [0.002, 0.045], [0.018, 0.08], [0.05, 0.102], [0.085, 0.102], [0.118, 0.084], [0.128, 0.076], [0.135, 0.066], [0.165, 0.055], [0.195, 0.056], [0.222, 0.066], [0.23, 0.075], [0.262, 0.083], [0.3, 0.08], [0.332, 0.058], [0.35, 0.03], [0.355, 0]]
const [THICK, TOP] = [0.032, 0.02]
const STRINGS = [-0.0165, -0.0055, 0.0055, 0.0165]

const box = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)

/** The body with the strings along +z and towards +y. */
function bodyShape() {
  const points = [...OUTLINE.map(([z, w]) => new THREE.Vector2(w, z)), ...OUTLINE.slice(1, -1).reverse().map(([z, w]) => new THREE.Vector2(-w, z))]
  return new THREE.ExtrudeGeometry(new THREE.Shape(points), { depth: THICK - 0.008, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 1, curveSegments: 1 })
    // The shape lies in the plane of x and y, and its depth becomes the height.
    .rotateX(Math.PI / 2).translate(0, THICK / 2 - 0.004, 0)
}

function violinParts(outfit, bones) {
  const add = (geometry, colour, shine = 0.45) => outfit.shape(geometry, { bones, colour, shine })
  add(bodyShape(), ([, y]) => (Math.abs(y) < THICK / 2 - 0.003 ? DARK : VARNISH))
  add(box(0, 0.006, 0.41, 0.024, 0.018, 0.13), VARNISH)
  add(box(0, 0.006, 0.505, 0.02, 0.022, 0.07), DARK)
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.034, 12).rotateZ(Math.PI / 2).translate(0, 0, 0.553), DARK)
  add(new THREE.CylinderGeometry(0.007, 0.007, 0.042, 8).rotateZ(Math.PI / 2).translate(0, 0, 0.553), VARNISH)
  // The fingerboard and the tailpiece are black, and rise to the bridge.
  add(box(0, 0, 0, 0.032, 0.007, 0.265).rotateX(0.05).translate(0, 0.031, 0.345), EBONY)
  add(box(0, 0, 0, 0.034, 0.008, 0.11).rotateX(-0.09).translate(0, 0.036, 0.088), EBONY)
  add(new THREE.CylinderGeometry(0.036, 0.034, 0.014, 12).scale(1, 1, 0.75).translate(-0.052, 0.03, 0.032), EBONY)
  add(box(0, 0.032, 0.195, 0.041, 0.028, 0.004), PALE, 0.1)
  for (const [k, z] of [0.485, 0.5, 0.515, 0.53].entries()) add(new THREE.CylinderGeometry(0.004, 0.006, 0.05, 6).rotateZ(Math.PI / 2).translate(k % 2 ? 0.02 : -0.02, 0.008, z), EBONY)
  for (const x of STRINGS) {
    add(box(x * 0.9, 0.0465, 0.168, 0.0012, 0.0012, 0.054), PALE, 0.8)
    add(box(0, 0, 0, 0.0012, 0.0012, 0.285).rotateX(0.075).translate(x * 0.75, 0.0365, 0.337), PALE, 0.8)
  }
  for (const side of [-1, 1]) {
    add(box(0, 0, 0, 0.005, 0.001, 0.062).rotateY(side * 0.16).translate(side * 0.036, TOP - 0.003, 0.19), EBONY, 0)
    for (const [x, z] of [[0.028, 0.222], [0.044, 0.158]]) add(new THREE.CylinderGeometry(0.0045, 0.0045, 0.001, 8).translate(side * x, TOP - 0.003, z), EBONY, 0)
  }
}

/** The bow lies along +z from the hand, with its hair towards -y. */
function bowParts(outfit, bones) {
  const add = (geometry, colour, shine = 0.4) => outfit.shape(geometry, { bones, colour, shine })
  add(new THREE.CylinderGeometry(0.0032, 0.0046, 0.74, 6).rotateX(Math.PI / 2).translate(0, 0, 0.33), '#5b2c14')
  add(box(0, -0.011, 0.03, 0.011, 0.018, 0.045), EBONY)
  add(box(0, -0.0205, 0.365, 0.009, 0.0016, 0.63), '#e9e2d0', 0.1)
  add(box(0, -0.01, 0.688, 0.008, 0.022, 0.014), '#e9e2d0')
}

/** A violin in the left hand and a bow in the right one. In the poses that play it lies on the shoulder, and otherwise both hang down. */
export function addViolin(outfit, wearer) {
  const [violin, bow] = [outfit.bone(), outfit.bone()]
  violinParts(outfit, [[violin, 1]])
  bowParts(outfit, [[bow, 1]])

  const { person } = wearer
  const { eye, clips } = person.character
  const vector = (list) => new THREE.Vector3(...list)
  /** The end below the chin and the direction of the strings, as they lie on the body in the rest pose of the skeleton. */
  const onBody = (() => {
    const { motion } = person
    person.motion = { clip: 'pose-violin', from: 'pose-violin', time: clips['pose-violin'].duration / 4, fromTime: 0, fade: 1 }
    wearer.follow()
    const inverse = wearer.pose('Spine2').clone().invert()
    const [x, y, z] = VIOLIN.chin
    const chin = vector([(x * eye) / ADULT_EYE, y * eye, (z * eye) / ADULT_EYE]).applyMatrix4(inverse)
    const up = vector(VIOLIN.up).transformDirection(inverse)
    person.motion = motion
    wearer.follow()
    return { chin, up }
  })()
  const rest = Object.fromEntries(Object.entries(REST).map(([key, way]) => [key, vector(way).normalize()]))
  const turned = new THREE.Matrix4()
  const [right, up, along, way, over] = Array.from({ length: 5 }, () => new THREE.Vector3())
  /** Sets a matrix from the directions +z and about +y, and a place. */
  const put = (matrix, z, y, place) => {
    right.crossVectors(y, z).normalize()
    return matrix.makeBasis(right, over.crossVectors(z, right), z).setPosition(place)
  }

  outfit.each(() => {
    const { clip, from, fade } = person.motion
    const share = (PLAYS.test(clip) ? fade : 0) + (PLAYS.test(from) ? 1 - fade : 0)
    const [left, hand] = [wearer.grip('L'), wearer.grip('R')]
    turned.makeRotationY(person.heading)
    const spine = wearer.pose('Spine2')
    const chin = onBody.chin.clone().applyMatrix4(spine).applyMatrix4(wearer.place)
    along.copy(left).sub(chin).normalize()
    up.copy(onBody.up).transformDirection(spine).transformDirection(turned)
    along.lerp(way.copy(rest.along).transformDirection(turned), 1 - share).normalize()
    up.lerp(way.copy(rest.up).transformDirection(turned), 1 - share).normalize()
    const end = left.clone().addScaledVector(along, -VIOLIN.neck)
    put(outfit.matrixOf(violin), along, up, end)
    // The bow goes from the hand over the strings.
    over.crossVectors(along, right)
    const strings = end.addScaledVector(along, VIOLIN.strings).addScaledVector(over, VIOLIN.height)
    way.copy(rest.bow).transformDirection(turned)
    strings.sub(hand)
    // While the arms go up, the bow does not turn to the strings before it is near them.
    if (share < 1) strings.normalize().lerp(way, 1 - share)
    put(outfit.matrixOf(bow), strings.normalize(), share > 0.5 ? up : along, hand)
  })
}

const [LONG, WIDE, HIGH, WALL] = [0.78, 0.25, 0.085, 0.008]
const [LEATHER, VELVET, COPPER, GOLD, STEEL] = ['#1a1719', '#5e1420', '#a8623a', '#c9a24a', '#b9bcc0']
/** Most of the coins that the player drops stay in sight. */
const GIVEN = 8
const coinShape = (radius) => new THREE.CylinderGeometry(radius, radius, 0.003, 10)
/** Coins of other people: [right, back, radius, colour]. */
const COINS = [[-0.21, 0.02, 0.013, GOLD], [-0.18, 0.05, 0.011, COPPER], [-0.24, 0.045, 0.012, STEEL], [-0.1, -0.03, 0.013, GOLD], [-0.05, 0.03, 0.01, COPPER], [0.02, -0.04, 0.012, GOLD], [0.06, 0.05, 0.013, STEEL], [0.11, 0.0, 0.011, GOLD], [0.16, -0.05, 0.01, COPPER], [0.19, 0.03, 0.013, GOLD], [-0.15, -0.055, 0.011, COPPER], [0.26, -0.01, 0.012, STEEL]]
const PLACES = [[0.03, 0.01], [-0.02, -0.02], [0.09, -0.045], [-0.13, 0.015], [0.13, 0.055], [-0.07, 0.065], [0.21, -0.02], [-0.27, -0.03]]

function tray(add, bottom) {
  add(box(0, bottom + WALL / 2, 0, LONG, WALL, WIDE), LEATHER)
  add(box(0, bottom + WALL + 0.004, 0, LONG - 0.02, 0.006, WIDE - 0.02), VELVET)
  for (const side of [-1, 1]) {
    add(box((side * (LONG - WALL)) / 2, bottom + HIGH / 2, 0, WALL, HIGH, WIDE), LEATHER)
    add(box(0, bottom + HIGH / 2, (side * (WIDE - WALL)) / 2, LONG, HIGH, WALL), LEATHER)
  }
}

/** The open case on the ground with coins in it. The story sets `case`, `coin` and `coins` of the person, see MusicianStory.js. */
export function addViolinCase(outfit, wearer) {
  const bone = outfit.bone()
  const add = (geometry, colour, shine = 0) => outfit.shape(geometry, { bones: [[bone, 1]], colour, shine })
  tray((geometry, colour) => add(geometry.translate(0, 0.012, 0), colour), 0)
  // The lid stands open on the side of the musician and leans back.
  tray((geometry, colour) => add(geometry.translate(0, 0, WIDE / 2).rotateX(-1.92).translate(0, HIGH + 0.012, -WIDE / 2 - 0.004), colour), 0)
  const floor = 0.012 + WALL + 0.0095
  for (const [i, [x, z, radius, colour]] of COINS.entries()) add(coinShape(radius).translate(x, floor + (i % 3) * 0.0012, z), colour, 0.8)
  const given = PLACES.map(([x, z]) => {
    const own = outfit.bone()
    outfit.shape(coinShape(0.0125).translate(x, floor + 0.004, z), { bones: [[own, 1]], colour: GOLD, shine: 0.9 })
    return own
  })
  const falling = outfit.bone()
  outfit.shape(coinShape(0.014), { bones: [[falling, 1]], colour: GOLD, shine: 0.9 })
  const turn = new THREE.Matrix4()
  outfit.each(() => {
    const { case: at, coin, coins = 0 } = wearer.person
    const matrix = outfit.matrixOf(bone)
    if (at) matrix.makeRotationY(at.heading).setPosition(at.x, at.y, at.z)
    else matrix.copy(HIDDEN)
    given.forEach((own, i) => outfit.matrixOf(own).copy(i < Math.min(coins, GIVEN) ? matrix : HIDDEN))
    if (coin) outfit.matrixOf(falling).makeRotationX(coin.turn).premultiply(turn.makeRotationY(coin.turn * 0.4)).setPosition(coin.x, coin.y, coin.z)
    else outfit.matrixOf(falling).copy(HIDDEN)
  })
}

