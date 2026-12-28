import * as THREE from 'three'
import { ADULT_EYE, CANDLE, LANTERN } from '../../people/candles.js'

const [WAX, FLAME, HOT, GLASS, IRON] = ['#e9b878', '#ff9a3c', '#ffd890', '#ff9340', '#26272b']
/** A flame that is brighter than white gets a soft glow from the picture. */
const [BRIGHT, WARM, DIM] = [5, 1.9, 1.35]

/** The shape of a flame around its middle: round below and pointed above. */
function flame(size) {
  const profile = [[0, -0.5], [0.16, -0.42], [0.24, -0.2], [0.2, 0.05], [0.1, 0.32], [0, 0.6]]
  return new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r * size, y * size)), 7)
}

/** Moves a light with the hand, and lets its flame flicker. `size` is the size of the flame at each moment, and 0 is a flame that is out. */
function follow(outfit, wearer, thing, flameBone, at, size = () => 1) {
  let time = wearer.person.motion.time * 7
  const m = new THREE.Matrix4()
  outfit.each((dt) => {
    time += dt
    const { heading } = wearer.person
    const place = wearer.grip('R')
    const matrix = outfit.matrixOf(thing).makeRotationY(heading).setPosition(place)
    const flicker = 1 + 0.1 * Math.sin(time * 9.7) + 0.08 * Math.sin(time * 23.1 + 1)
    const [wide, high] = [(2 - flicker) * size(), flicker * size()]
    outfit.matrixOf(flameBone).copy(matrix).multiply(m.makeScale(wide, high, wide).setPosition(0, at, 0))
  })
}

const sizeOf = ({ person: { character, scale } }) => (character.eye / ADULT_EYE) * scale

/** A candle in a small glass, in the right hand. The other hand is beside it, see src/people/candles.js. */
export function addCandle(outfit, wearer, size) {
  const [bone, tip] = [outfit.bone(), outfit.bone()]
  const up = (CANDLE.flame[1] - CANDLE.fist[1]) * sizeOf(wearer)
  const bones = [[bone, 1]]
  outfit.shape(new THREE.CylinderGeometry(0.03, 0.026, 0.085, 12).translate(0, 0.012, 0), { bones, colour: WAX, shine: DIM })
  // The upper half of the glass is open, and the light of the flame shines through it.
  outfit.shape(new THREE.CylinderGeometry(0.036, 0.033, 0.05, 12, 1, true).translate(0, 0.075, 0), { bones, colour: GLASS, shine: WARM })
  outfit.shape(flame(0.05), { bones: [[tip, 1]], colour: ([, y]) => (y < 0 ? HOT : FLAME), shine: BRIGHT })
  follow(outfit, wearer, bone, tip, up, size)
}

/** A square lantern with an iron frame, which hangs from the right hand. */
export function addLantern(outfit, wearer) {
  const [bone, tip] = [outfit.bone(), outfit.bone()]
  const down = (LANTERN.flame[1] - LANTERN.fist[1]) * sizeOf(wearer)
  const bones = [[bone, 1]]
  const iron = { bones, colour: IRON, shine: 0.5 }
  const [half, low, high] = [0.058, down - 0.085, down + 0.085]
  for (const [x, z] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) outfit.shape(new THREE.BoxGeometry(0.009, high - low, 0.009).translate(x * half, (low + high) / 2, z * half), iron)
  outfit.shape(new THREE.BoxGeometry(half * 2.3, 0.014, half * 2.3).translate(0, low, 0), iron)
  outfit.shape(new THREE.ConeGeometry(half * 1.75, 0.055, 4).rotateY(Math.PI / 4).translate(0, high + 0.026, 0), iron)
  outfit.shape(new THREE.TorusGeometry(0.05, 0.0035, 5, 14).translate(0, -0.05, 0), iron)
  outfit.shape(new THREE.CylinderGeometry(0.026, 0.026, 0.06, 10).translate(0, low + 0.037, 0), { bones, colour: WAX, shine: WARM })
  outfit.shape(flame(0.05), { bones: [[tip, 1]], colour: ([, y]) => (y < 0 ? HOT : FLAME), shine: BRIGHT })
  follow(outfit, wearer, bone, tip, down)
}
