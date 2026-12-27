import * as THREE from 'three'
import { LEANING_HOUSE } from './layout.js'
import { WHITE, WHITE_SNOW, hipRoof, toyWindow } from './house.js'
import { Puppet } from './toy/Puppet.js'
import { arch, ball, cookie, cord, plate, quilt, rod, softBox, turned } from './toy/shapes.js'
import { FELT, GLOSS, GLOW, WOOD } from './toy/finish.js'

const WALL = ['#e3a698', '#f3cdb8']
const LID = '#eab3a0'
const HEIGHT = 12
/** The walls bend at these four levels. */
const LEVELS = 4
const STEP = HEIGHT / (LEVELS - 1)
const CAP = { y: 13.6, radius: 3.5, long: 8.4, bones: 5 }
const EYE = { x: 2.35, y: 7.3, w: 2.2, h: 2.5 }

const BREATH = 4.6
/** After so many breaths it almost falls, and stands up again. */
const BREATHS = 6
const smooth = (a, b, t) => {
  const k = Math.max(0, Math.min(1, (t - a) / (b - a)))
  return k * k * (3 - 2 * k)
}

/** How the house sleeps at a time in seconds: its lean in radians, its breath from 0 to 1, and how far its eyes are open. */
export function sleepAt(time) {
  const round = time / BREATH
  const n = Math.floor(round) % BREATHS
  const t = round - Math.floor(round)
  const breath = smooth(0, 0.42, t) * (1 - smooth(0.5, 0.95, t))
  // Each breath out lets it sink a little lower.
  const sunk = (n + smooth(0.45, 0.95, t)) / BREATHS
  // It wakes for a moment, stands up too far, and goes back to sleep.
  const jerk = n === 0 && time >= BREATH * BREATHS ? 1 - smooth(0, 0.13, t) : 0
  const wobble = n === 0 ? Math.sin(t * 26) * Math.exp(-t * 7) * 0.05 : 0
  const isStartled = n === 0 && time >= BREATH * BREATHS ? smooth(0, 0.05, t) * (1 - smooth(0.25, 0.75, t)) : 0
  return { lean: 0.07 + 0.17 * (sunk * (1 - jerk) + jerk) - 0.03 * breath + wobble, breath, open: isStartled * 0.55 }
}

/** The Leaning House as an old gentleman who sleeps while he stands. Two windows are its eyes and the door is its mouth. */
export class LeaningHouse {
  constructor(material) {
    const puppet = new Puppet()
    const { x, z, turn, width: w, depth: d } = LEANING_HOUSE
    const front = d / 2
    this.root = puppet.bone(null, [x, 0, z])
    this.root.rotation.y = turn
    this.levels = []
    for (let k = 0; k < LEVELS; k++) this.levels.push(puppet.bone(this.levels[k - 1] ?? this.root, [0, k ? STEP : 0, 0], k * STEP))
    const walls = () => puppet.along(this.levels, (p) => p.y / STEP)

    const box = walls()
    box.add(WOOD, WALL, softBox(w, HEIGHT, d, 0.4, [6, 9, 4]), [0, HEIGHT / 2, 0])
    box.add(WOOD, '#8d8a92', softBox(w + 0.4, 1, d + 0.4, 0.2, [1, 1, 1]), [0, 0.4, 0])
    box.add(WOOD, WHITE, softBox(w + 0.8, 0.6, d + 0.8, 0.22), [0, HEIGHT - 0.1, 0])
    box.add(WOOD, WHITE, softBox(w + 0.4, 0.34, d + 0.4, 0.14), [0, 4.5, 0])
    for (const sx of [-1, 1]) {
      box.add(WOOD, WHITE, plate(0.8, HEIGHT - 5, 0.4, 0.15, [1, 5, 1]), [sx * (w / 2 - 0.42), 8.1, front + 0.05])
      for (let k = 0; k < 4; k++) box.add(WOOD, k % 2 ? '#cf9a90' : '#e6bcae', plate(1.15, 0.86, 0.4, 0.14), [sx * (w / 2 - 0.5), 1.35 + k * 0.92, front + 0.05])
      toyWindow(box, sx * 2.75, 1.7, front, 1.15, 1.7, {})
      box.place([(sx * w) / 2, 0, 0], (sx * Math.PI) / 2, () => {
        for (const wx of [-3.9, -1.3, 1.3, 3.9]) for (const [y, h] of [[1.7, 1.7], [5.4, 2], [8.9, 1.7]]) toyWindow(box, wx, y, 0, 1.15, h, { isLit: (wx * 2 + y) % 3 < 1.4, hasSill: false })
      })
      this.eye(box, sx, front)
    }
    this.face(box, front)
    hipRoof(box, HEIGHT + 0.2, w, d, 4, 1.6, '#5d6f88', 18)

    // Everything that moves on the face.
    this.lids = [-1, 1].map((sx) => {
      const lid = puppet.bone(this.levels[2], [sx * EYE.x, EYE.y + EYE.h / 2 - 2 * STEP, front + 0.12])
      const on = puppet.on(lid)
      on.add(WOOD, LID, softBox(EYE.w + 0.12, EYE.h * 0.95, 1.1, 0.5, [3, 3, 1]), [0, -EYE.h * 0.46, -0.08])
      // The line of the closed eye, with lashes.
      const line = [-1, -0.5, 0, 0.5, 1].map((t) => [t * EYE.w * 0.52, -EYE.h * (0.94 - 0.16 * t * t), 0.36 - 0.12 * t * t])
      on.add(WOOD, '#5a2f38', cord(line, 0.12, 12))
      for (const t of [-0.8, -0.3, 0.3, 0.8]) on.add(WOOD, '#5a2f38', rod([t * EYE.w * 0.5, -EYE.h * (0.93 - 0.14 * t * t), 0.36], [t * EYE.w * 0.62, -EYE.h * (1.07 - 0.14 * t * t), 0.72], 0.07, 6))
      return lid
    })
    this.brows = [-1, 1].map((sx) => {
      const brow = puppet.bone(this.levels[2], [sx * EYE.x, EYE.y + EYE.h * 0.72 - 2 * STEP, front + 0.35])
      puppet.on(brow).add(FELT, '#eef0f6', cord([[-1.45, -0.28, 0], [-0.6, 0.22, 0.12], [0.5, 0.24, 0.12], [1.45, -0.3, 0]], 0.34, 12, 8))
      return brow
    })
    this.mouth = puppet.bone(this.levels[0], [0, 0.35, front + 0.1])
    puppet.on(this.mouth).add(GLOW, ['#b8321e', '#ff9a4a'], cookie(arch(1.7, 2.15), 0.12, 0.05), [0, 0, 0.2])
    this.moustache = puppet.bone(this.levels[1], [0, 3.35 - STEP, front + 0.6])
    for (const sx of [-1, 1]) puppet.on(this.moustache).add(FELT, '#eef0f6', cord([[0, 0.1, 0], [sx * 0.7, 0.18, 0.1], [sx * 1.45, -0.2, 0.05], [sx * 2, 0.18, -0.05]], 0.3, 12, 8), [0, 0, 0], [0, 0, 0], [1, 1, 0.9])
    this.cap(puppet)
    this.letters = [0, 1, 2].map((k) => {
      const letter = puppet.bone(this.root)
      const on = puppet.on(letter)
      for (const [a, b] of [[[-0.5, 0.55], [0.5, 0.55]], [[0.5, 0.55], [-0.5, -0.55]], [[-0.5, -0.55], [0.5, -0.55]]]) on.add(FELT, ['#ffe2a8', '#ffd07a', '#ffeecb'][k], rod([...a, 0], [...b, 0], 0.17, 7))
      return letter
    })
    this.puppet = puppet.build(material)
    this.puppet.mesh.castShadow = this.puppet.mesh.receiveShadow = true
    this.objects = [this.root, this.puppet.mesh]
    this.time = 0
    this.fright = 0
    this.update(0)
  }

  eye(box, sx, front) {
    const [x, { y, w, h }] = [sx * EYE.x, EYE]
    box.add(WOOD, WHITE, softBox(w + 0.75, h + 0.75, 0.4, 0.2, [2, 2, 1]), [x, y, front + 0.02])
    box.add(GLOW, ['#ff9a35', '#ffe2a0'], new THREE.PlaneGeometry(w, h, 1, 3), [x, y, front + 0.24])
    // A sleepy eye looks down from below the lid.
    box.add(GLOSS, '#3a2430', ball(0.62, 14), [x, y - 0.35, front + 0.14], [0, 0, 0], [1, 1.1, 0.35])
    // A cushion of snow lies in the bag below each eye.
    box.add(FELT, WHITE_SNOW, cord([[x - 1.35, y - h * 0.58, front + 0.35], [x, y - h * 0.68, front + 0.5], [x + 1.35, y - h * 0.58, front + 0.35]], 0.2, 8, 7))
  }

  face(box, front) {
    // The bay in the middle is its nose.
    box.add(WOOD, ['#e39c8c', '#f0bda8'], softBox(1.7, 2.9, 1.7, 0.7, [2, 3, 2]), [0, 5.2, front + 0.45])
    box.add(WOOD, '#e58f82', ball(1.12, 16), [0, 4.4, front + 0.95], [0, 0, 0], [1.1, 0.86, 0.85])
    box.add(FELT, WHITE_SNOW, turned([[0.98, 0], [1.02, 0.15], [0.7, 0.4], [0, 0.5]], 12), [0, 6.5, front + 0.5], [0.12, 0, 0], [0.95, 1, 0.9])
    for (const sx of [-1, 1]) box.add(WOOD, '#ec8f8a', ball(0.85, 14), [sx * 3.15, 5.25, front - 0.05], [0, 0, 0], [1, 0.75, 0.3])
    box.add(WOOD, WHITE, cookie(arch(2.5, 2.75), 0.3, 0.1), [0, 0.2, front])
    box.add(WOOD, '#5a2530', cookie(arch(1.95, 2.4), 0.2, 0.05), [0, 0.3, front + 0.16])
    // A red carpet comes out of the door like a tongue.
    box.add(FELT, ['#a8283a', '#d24a55'], quilt([[-0.75, 0.16, front + 3.6], [0.75, 0.16, front + 3.6], [0.7, 0.5, front + 0.3], [-0.7, 0.5, front + 0.3]], { nu: 6, nv: 6, thick: 0.13 }))
    box.add(FELT, '#d24a55', ball(0.78, 12), [0, 0.14, front + 3.5], [0, 0, 0], [1, 0.18, 0.8])
  }

  /** A night cap on the roof. Its tip hangs over the side to which the house leans. */
  cap(puppet) {
    const { y, radius, long, bones } = CAP
    const step = long / (bones - 1)
    const top = this.levels[LEVELS - 1]
    this.tip = []
    for (let k = 0; k < bones; k++) this.tip.push(puppet.bone(this.tip[k - 1] ?? top, [0, k ? step : y - HEIGHT, 0], y + k * step))
    const box = puppet.along(this.tip, (p) => (p.y - y) / step)
    const wide = (t) => radius * (1 - t) ** 0.8 + 0.32
    const stripes = 9
    for (let k = 0; k < stripes; k++) {
      const [a, b] = [k / stripes, (k + 1) / stripes]
      box.add(FELT, k % 2 ? '#f0e6d2' : '#3f62a3', turned([0, 0.33, 0.67, 1].map((t) => [wide(a + (b - a) * t) + Math.sin(t * Math.PI) * 0.12, y + (a + (b - a) * t) * long]), 20))
    }
    puppet.on(this.tip[0]).add(FELT, '#f4eee2', new THREE.TorusGeometry(radius + 0.2, 0.62, 9, 26), [0, y, 0], [Math.PI / 2, 0, 0], [1, 1.05, 1])
    const pom = puppet.on(this.tip[bones - 1])
    pom.add(FELT, '#f4eee2', new THREE.IcosahedronGeometry(1, 2), [0, y + long + 0.5, 0])
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4
      const h = 1 - (k / 13) * 2
      const r = Math.sqrt(1 - h * h) * 0.75
      pom.add(FELT, '#ffffff', ball(0.42, 7), [Math.cos(a) * r, y + long + 0.5 + h * 0.75, Math.sin(a) * r])
    }
  }

  /** A shake of the globe wakes it for a moment. */
  startle() {
    this.fright = 1
  }

  update(dt) {
    this.time += dt
    this.fright = Math.max(0, this.fright - dt / 3.5)
    const { time, fright } = this
    const { lean, breath, open } = sleepAt(time)
    const tremble = Math.sin(time * 31) * 0.03 * fright ** 2
    const bend = lean * (1 - 0.6 * smooth(0, 0.5, fright)) + tremble
    this.levels[0].rotation.z = bend * 0.25
    for (let k = 1; k < LEVELS; k++) this.levels[k].rotation.z = bend * 0.25 * (1 + k * 0.25)
    // The belly grows with the breath, and the head keeps its size.
    this.levels[1].scale.set(1 + breath * 0.035, 1 + breath * 0.03, 1 + breath * 0.05)
    this.levels[2].scale.set(1 / (1 + breath * 0.035), 1, 1 / (1 + breath * 0.05))
    const awake = Math.max(open, smooth(0.15, 0.6, fright))
    this.lids.forEach((lid, k) => lid.scale.set(1, 1 - awake * (k ? 0.62 : 0.8), 1))
    this.brows.forEach((brow, k) => {
      brow.position.y = EYE.y + EYE.h * 0.72 - 2 * STEP + 0.12 * breath + awake * 0.5
      brow.rotation.z = (k ? -1 : 1) * (0.16 - awake * 0.3) + 0.04 * breath
    })
    this.mouth.scale.set(1 - breath * 0.12, 0.62 + breath * 0.32 + awake * 0.1, 1)
    this.moustache.rotation.z = Math.sin(time * 9) * 0.03 * (1 - breath)
    this.moustache.position.z = LEANING_HOUSE.depth / 2 + 0.6 + (1 - breath) * 0.12
    this.tip.forEach((bone, k) => { if (k) bone.rotation.z = 0.5 + k * 0.07 + 0.05 * Math.sin(time * 1.37 - k * 0.6) + tremble * 4 })
    this.letters.forEach((letter, k) => {
      const t = (time / (BREATH * 1.5) + k / 3) % 1
      letter.position.set(-3.2 - t * 3 - Math.sin(t * 9) * 0.5, 12 + t * 8, LEANING_HOUSE.depth / 2 + 1.5)
      letter.rotation.z = Math.sin(t * 7 + k) * 0.3
      letter.scale.setScalar(Math.max(1e-3, (0.5 + t * 1.1) * smooth(0, 0.15, t) * (1 - smooth(0.8, 1, t)) * (1 - smooth(0, 0.2, fright))))
    })
  }
}
