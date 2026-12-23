import * as THREE from 'three'
import { rng } from '../../random.js'

const UP = new THREE.Vector3(0, 1, 0)
const mix = (a, b, t) => a + (b - a) * t

/** A thin round line through points, in the frame of one bone. */
function cord(outfit, points, radius, options) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)))
  outfit.shape(new THREE.TubeGeometry(curve, points.length * 3, radius, 5), options)
}

/** A paper bag that hangs from a closed hand: { size: [along, height, across], colour, trim, turn }. It swings a little with the steps. */
export function addBag(outfit, wearer, side, { size: [along, height, across], colour, trim = '#d9cfba', turn = 0, out = 0, gifts = [] }) {
  const bone = outfit.bone()
  const bones = [[bone, 1]]
  const drop = 0.15
  const aside = side === 'L' ? out : -out
  const wall = (y) => mix(0.94, 1, (y + drop + height) / height)
  const box = new THREE.BoxGeometry(across, height, along).translate(0, -drop - height / 2, 0)
  const { position } = box.attributes
  for (let i = 0; i < position.count; i++) position.setXYZ(i, position.getX(i) * wall(position.getY(i)) + aside, position.getY(i), position.getZ(i) * wall(position.getY(i)))
  outfit.shape(box, { bones, colour })
  // A plain band and a square stand for the print of a shop.
  for (const s of [-1, 1]) outfit.shape(new THREE.PlaneGeometry(along * 0.42, along * 0.42).rotateZ(Math.PI / 4).rotateY((s * Math.PI) / 2).translate(aside + s * (across / 2 + 0.002), -drop - height * 0.52, 0), { bones, colour: trim })
  for (const s of [-1, 1]) {
    const [x, w] = [aside + (s * across) / 2.4, along * 0.24]
    cord(outfit, [[x, -drop - 0.03, -w], [x * 0.7, -drop * 0.5, -w * 0.7], [0, 0.004, -0.02], [0, 0.004, 0.02], [x * 0.7, -drop * 0.5, w * 0.7], [x, -drop - 0.03, w]], 0.0035, { bones, colour: trim })
  }
  for (const { at: [gx, gz], radius, length, colour: c } of gifts) {
    outfit.shape(new THREE.CylinderGeometry(radius, radius, length, 10).rotateX(0.16).translate(aside + gx, -drop - height + length / 2 + 0.02, gz), { bones, colour: c, shine: 0.2 })
  }
  const swing = { x: 0, v: 0 }
  outfit.each((dt) => {
    const { heading, speed = 0, motion } = wearer.person
    // The bag is a slow pendulum that the arm pushes.
    const push = Math.sin(motion.time * 5.2 + (side === 'L' ? 0 : Math.PI)) * Math.min(1, speed) * 0.09
    swing.v += ((push - swing.x) * 26 - swing.v * 3) * Math.min(dt, 0.05)
    swing.x += swing.v * Math.min(dt, 0.05)
    outfit.matrixOf(bone).makeRotationY(heading + turn).multiply(new THREE.Matrix4().makeRotationX(swing.x)).setPosition(wearer.grip(side))
  })
}

const SAG = 0.05

/**
 * A rope with a loop for each hand. `ends` are the hands of the first and the last person as [wearer, side], and
 * `pairs` lists the two hands between which the rope passes. All points of the rope come from the hands in each frame.
 */
export function addRope(outfit, { ends: [first, last], pairs, colour = '#c9402f', loops = ['#e0b23a', '#3a78b0', '#4a9a52'] }) {
  const nodes = [first, ...pairs, last].map(() => outfit.bone())
  const [around, along] = [6, 9]
  for (let n = 1; n < nodes.length; n++) outfit.sheet(along, around + 1, (i, k) => {
    const t = i / (along - 1)
    const a = (k / around) * Math.PI * 2
    return { p: [Math.cos(a) * 0.009, Math.sin(a) * 0.009 - SAG * 4 * t * (1 - t), 0], bones: [[nodes[n - 1], 1 - t], [nodes[n], t]], colour }
  })
  const hands = pairs.flatMap((pair, i) => pair.map((hand) => ({ hand, node: nodes[i + 1], bone: outfit.bone(), colour: loops[i % loops.length] })))
  // A loop is a flat strap from the rope to the fist and around it.
  for (const { node, bone, colour: c } of hands) {
    outfit.sheet(2, 5, (i, k) => ({ p: [0, (i - 0.5) * 0.022, 0], bones: [[node, 1 - k / 4], [bone, k / 4]], colour: c }))
    outfit.shape(new THREE.TorusGeometry(0.03, 0.008, 6, 12), { bones: [[bone, 1]], colour: c })
  }
  const m = new THREE.Matrix4()
  outfit.each(() => {
    const at = (bone, p) => outfit.matrixOf(bone).makeTranslation(p)
    const held = hands.map(({ hand: [wearer, side], bone }) => {
      const p = wearer.grip(side)
      at(bone, p).multiply(m.makeRotationY(wearer.person.heading))
      return p
    })
    at(nodes[0], first[0].grip(first[1]))
    at(nodes.at(-1), last[0].grip(last[1]))
    pairs.forEach((_, i) => {
      const p = held[i * 2].add(held[i * 2 + 1]).divideScalar(2)
      p.y -= 0.03
      at(nodes[i + 1], p)
    })
  })
}

const TREE = { length: 2.15, thick: 0.17, twigs: 1100 }

/** A spruce in a net, with its trunk in the hand of the person in front and its tip in the hand of the person behind. */
export function addTree(outfit, [front, back], side) {
  const { length, thick, twigs } = TREE
  const bone = outfit.bone()
  const bones = [[bone, 1]]
  const random = rng(77)
  // +z leads from the hand on the trunk to the hand at the tip. The trunk sticks out in front of the first hand.
  const girthAt = (t) => thick * Math.min(1, t * 6 + 0.25) * (1 - t ** 1.7) ** 0.8 + 0.012
  const start = 0.16
  outfit.shape(new THREE.CylinderGeometry(0.026, 0.034, 0.4, 9).rotateX(-Math.PI / 2).translate(0, 0, 0.02), { bones, colour: '#4a3626' })
  outfit.shape(new THREE.CylinderGeometry(0.034, 0.034, 0.004, 9).rotateX(-Math.PI / 2).translate(0, 0, -0.18), { bones, colour: '#b99a6c' })
  outfit.sheet(18, 15, (i, k) => {
    const [t, a] = [i / 17, (k / 14) * Math.PI * 2]
    const r = girthAt(t) * 0.86 * (1 + 0.07 * Math.sin(a * 5 + i * 1.7))
    return { p: [Math.cos(a) * r, Math.sin(a) * r, start + t * length], bones, colour: '#0f2016' }
  })
  const [d, side1, n] = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  for (let i = 0; i < twigs; i++) {
    const t = random() ** 1.15 * 0.985
    const a = random() * Math.PI * 2
    const r = girthAt(t) * random.range(0.78, 0.98)
    n.set(Math.cos(a), Math.sin(a), 0)
    d.copy(n).multiplyScalar(random.range(0.1, 0.42)).add(side1.set(-Math.sin(a) * random.range(-0.35, 0.35), Math.cos(a) * random.range(-0.35, 0.35), 1)).normalize()
    side1.crossVectors(d, n).normalize()
    const [size, wide] = [random.range(0.07, 0.15), random.range(0.012, 0.024)]
    const root = n.clone().multiplyScalar(r).setZ(start + t * length)
    const shade = random.range(0.65, 1.35)
    const c = [0.022 * shade, 0.062 * shade, 0.03 * shade]
    outfit.sheet(2, 2, (row, k) => ({ p: root.clone().addScaledVector(d, row * size).addScaledVector(side1, (k - 0.5) * wide * (row ? 0.35 : 1)).toArray(), bones, colour: c }))
  }
  // The threads of the net run in both directions around the tree.
  for (const way of [1, -1]) for (let s = 0; s < 7; s++) {
    const line = Array.from({ length: 27 }, (_, i) => {
      const t = 0.01 + (i / 26) * 0.93
      const a = way * t * 9 + (s / 7) * Math.PI * 2
      const r = girthAt(t) + 0.004
      return [Math.cos(a) * r, Math.sin(a) * r, start + t * length]
    })
    outfit.sheet(27, 2, (i, k) => ({ p: [line[i][0], line[i][1], line[i][2] + (k - 0.5) * 0.007], bones, colour: '#c9cdc9' }))
  }
  const [a, b] = [new THREE.Vector3(), new THREE.Vector3()]
  const look = new THREE.Matrix4()
  outfit.each(() => {
    a.copy(front.grip(side))
    b.copy(back.grip(side))
    // lookAt gives a matrix whose +z leads from the second point to the first one.
    outfit.matrixOf(bone).copy(look.lookAt(b, a, UP)).setPosition(a)
  })
}

