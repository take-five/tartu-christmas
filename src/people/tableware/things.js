import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { joinParts } from '../gear/Gear.js'
import { VESSEL } from './holding.js'

const { high: HIGH, wide: WIDE } = VESSEL
const [WHITE, SAUCER, COFFEE, BOARD, FOAM, BEER, WINE, CLEAR, STEEL, SPONGE, CREAM, BERRY, GREEN, MEAT, POTATO] =
  ['#e6e0d5', '#a39b8f', '#3a1f12', '#8a6a48', '#efe6d2', '#b8701c', '#4d0d16', '#8f979b', '#b9bcc0', '#6b3a22', '#ead9c0', '#a3302a', '#5f7a3a', '#7a4526', '#d9b56a'].map(rgb)

/** The cup keeps the light from the middle of its saucer. */
const SHADED = SAUCER.map((v) => v * 0.55)

const lathe = (points, sides = 16) => new THREE.LatheGeometry(points.map(([r, y]) => new THREE.Vector2(r, y)), sides)
const disc = (r, y, sides = 14) => new THREE.CircleGeometry(r, sides).rotateX(-Math.PI / 2).translate(0, y, 0)
const box = (w, h, d, [x, y, z]) => new THREE.BoxGeometry(w, h, d).translate(x, y, z)
const lump = (w, h, [x, y, z]) => new THREE.SphereGeometry(1, 8, 5).scale(w, h, w).translate(x, y, z)

/** A glass with ribs, as those of Cruffin. */
function ribbed() {
  const ribs = 18
  const glass = lathe([[0, 0.001], [0.0265, 0], [0.03, 0.012], [WIDE, HIGH], [WIDE - 0.004, HIGH], [0.029, 0.03]], ribs * 2)
  const { position } = glass.attributes
  for (let i = 0; i < position.count; i++) {
    const [x, y, z] = [position.getX(i), position.getY(i), position.getZ(i)]
    if (y < 0.005 || y > HIGH - 0.012) continue
    const inside = Math.hypot(x, z) < 0.0295 && y > 0.02
    const size = inside ? 1 : 1 + 0.035 * (Math.floor(i / 6) % 2 ? 1 : -1)
    position.setXYZ(i, x * size, y, z * size)
  }
  glass.computeVertexNormals()
  return glass
}

const plate = [{ geometry: lathe([[0.05, 0], [0.095, 0.012], [0.092, 0.015], [0.062, 0.008]], 22), colour: WHITE }, { geometry: lathe([[0.062, 0.008], [0.05, 0.007], [0, 0.007]], 22), colour: WHITE.map((v) => v * 0.7) }]

/**
 * The things by name, as parts for joinParts(). The origin of a cup or a glass is the middle of its foot. A fork has its
 * tip at the origin and its handle along -z. Corners with `dye` take the colour of the guest.
 */
const THINGS = {
  glass: [{ geometry: ribbed(), colour: [1, 1, 1], dye: 1 }, { geometry: disc(0.031, 0.062), colour: COFFEE }],
  cup: [{ geometry: lathe([[0, 0.002], [0.02, 0], [0.031, 0.02], [WIDE, 0.055], [WIDE, HIGH], [WIDE - 0.003, HIGH], [0.031, 0.05]]), colour: [1, 1, 1], dye: 1 }, { geometry: disc(0.033, 0.072), colour: COFFEE }],
  beer: [{ geometry: lathe([[0, 0], [0.03, 0], [WIDE - 0.001, 0.07]]), colour: BEER }, { geometry: lathe([[WIDE - 0.001, 0.07], [WIDE, HIGH], [0.02, HIGH + 0.004], [0, HIGH + 0.004]]), colour: FOAM }],
  wine: [{ geometry: lathe([[0, 0], [0.028, 0.002], [0.04, 0.03], [0.041, 0.045]]), colour: WINE }, { geometry: disc(0.04, 0.046), colour: WINE }, { geometry: lathe([[0.041, 0.045], [WIDE, HIGH], [WIDE - 0.002, HIGH], [0.038, 0.047]]), colour: CLEAR }],
  saucer: [{ geometry: lathe([[0.04, 0], [0.074, 0.011], [0.071, 0.014], [0.05, VESSEL.foot - 0.002]], 20), colour: SAUCER }, { geometry: lathe([[0.051, VESSEL.foot - 0.002], [0.034, VESSEL.foot], [0, VESSEL.foot]], 20), colour: SHADED }],
  mat: [{ geometry: lathe([[0.046, 0], [0.046, 0.008], [0, VESSEL.foot]], 18), colour: BOARD }],
  cake: [...plate, { geometry: box(0.085, 0.036, 0.055, [0.02, 0.027, 0.012]), colour: SPONGE }, { geometry: box(0.086, 0.014, 0.056, [0.02, 0.052, 0.012]), colour: CREAM }, { geometry: lump(0.011, 0.01, [0.03, 0.064, 0.012]), colour: BERRY }],
  dinner: [...plate, { geometry: lump(0.038, 0.017, [0.03, 0.013, 0.02]), colour: MEAT }, { geometry: lump(0.026, 0.015, [-0.015, 0.012, 0.042]), colour: GREEN }, { geometry: lump(0.024, 0.017, [0.05, 0.012, -0.032]), colour: POTATO }],
  fork: [
    ...[-0.0075, 0, 0.0075].map((x) => ({ geometry: box(0.003, 0.002, 0.04, [x, 0, -0.02]), colour: STEEL })),
    { geometry: box(0.02, 0.0025, 0.018, [0, 0, -0.048]), colour: STEEL },
    { geometry: box(0.007, 0.003, 0.14, [0, 0, -0.125]), colour: STEEL },
  ],
  morsel: [{ geometry: box(0.018, 0.016, 0.02, [0, 0.004, -0.012]), colour: SPONGE }],
}
export const KINDS = Object.keys(THINGS)
export const thingsGeometry = () => joinParts(Object.values(THINGS).flatMap((parts, kind) => parts.map((part) => ({ ...part, kind }))))

/** What a guest can have, by the names that the rooms use: a drink with what lies below it, or a dish. */
export const SERVED = {
  redGlass: { vessel: 'glass', below: 'saucer', colour: '#b5431c' },
  greyGlass: { vessel: 'glass', below: 'saucer', colour: '#9aa19f' },
  cup: { vessel: 'cup', below: 'saucer', colour: '#e6e0d5' },
  blackCup: { vessel: 'cup', below: 'saucer', colour: '#2a2826' },
  clayCup: { vessel: 'cup', below: 'saucer', colour: '#a9826a' },
  beer: { vessel: 'beer', below: 'mat' },
  wine: { vessel: 'wine', below: 'mat' },
  cake: { dish: 'cake' },
  dinner: { dish: 'dinner' },
}
