import * as THREE from 'three'
import { rgb } from '../../geo/MeshBuilder.js'
import { PARTS, REACH } from '../material.js'
import { Gear, joinParts } from './Gear.js'
import { boneMatrix, placeOf } from './bone.js'

/** The blade and its holder below the sole, in metres. */
export const BLADE = 0.078
/** Farther away a skate has less than three pixels. */
const RANGE = 75
/** The boot covers the shoe of the person with this much room on each side. */
const ROOM = 0.012
/** Shoes above this height are the legs of long boots. */
const FOOT_TOP = 0.13
const SHOES = PARTS.indexOf('shoes')
const [STEEL, HOLDER, SOLE, WHITE, LACE] = ['#dfe7f0', '#c4c8cc', '#3a2a20', '#ffffff', '#cfd2d6'].map(rgb)
const BOOTS = ['#e9e7e2', '#2a2b31', '#e9e7e2', '#2a2b31', '#6f86a8'].map(rgb)

/** The outline of a boot from above, with the toe at z 0.5 and the heel at z -0.5. x is the half width. */
const OUTLINE = [[0, 0.5], [0.28, 0.47], [0.45, 0.36], [0.5, 0.2], [0.44, -0.02], [0.37, -0.22], [0.37, -0.36], [0.24, -0.47], [0, -0.5]]
/** Rings from the sole to the cuff: { y in metres, wide, from and to along the foot }. */
const RINGS = [
  { y: -0.012, wide: 1, from: -0.5, to: 0.5 },
  { y: 0.045, wide: 1.02, from: -0.5, to: 0.5 },
  { y: 0.08, wide: 0.9, from: -0.49, to: 0.42 },
  { y: 0.11, wide: 0.8, from: -0.46, to: 0.2 },
  { y: 0.145, wide: 0.72, from: -0.44, to: 0.05 },
  { y: 0.2, wide: 0.76, from: -0.46, to: 0.05 },
]

function shell() {
  const round = [...OUTLINE, ...OUTLINE.slice(1, -1).reverse().map(([x, z]) => [-x, z])]
  const [position, index, n] = [[], [], round.length]
  for (const { y, wide, from, to } of RINGS) for (const [x, z] of round) position.push(x * wide, y, from + (z + 0.5) * (to - from))
  for (let r = 0; r < RINGS.length - 1; r++) for (let i = 0; i < n; i++) {
    const [a, b] = [r * n + i, r * n + ((i + 1) % n)]
    index.push(a, a + n, b, b, a + n, b + n)
  }
  // The sole and the cuff close the shell.
  for (let i = 1; i < n - 1; i++) index.push(0, i, i + 1, (RINGS.length - 1) * n, (RINGS.length - 1) * n + i + 1, (RINGS.length - 1) * n + i)
  const geometry = new THREE.BufferGeometry().setIndex(index)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.computeVertexNormals()
  return geometry
}

/** Steel with a round toe, seen from the side. It is thicker than a real blade of 4 mm, or it would be too thin to see. */
function blade() {
  const side = new THREE.Shape()
  side.moveTo(-0.5, -BLADE + 0.004)
  side.lineTo(0.44, -BLADE)
  side.quadraticCurveTo(0.55, -BLADE + 0.004, 0.56, -0.036)
  side.lineTo(0.5, -0.042)
  side.lineTo(-0.5, -0.042)
  side.closePath()
  // The shape lies in x and y, and the blade in z and y.
  return new THREE.ExtrudeGeometry(side, { depth: 0.08, bevelEnabled: false, curveSegments: 3 }).translate(0, 0, -0.04).rotateY(-Math.PI / 2)
}

const holder = (z, long) => new THREE.BoxGeometry(0.2, 0.038, long).translate(0, -0.029, z)

/** One skate for a foot that is 1 m long and 1 m wide. The heights are real. */
export const skateGeometry = () => joinParts([
  { geometry: shell(), colour: WHITE, dye: 1 },
  { geometry: blade(), colour: STEEL },
  { geometry: holder(0.27, 0.26), colour: HOLDER },
  { geometry: holder(-0.3, 0.22), colour: HOLDER },
  { geometry: new THREE.BoxGeometry(0.9, 0.014, 0.9).translate(0, -0.008, 0), colour: SOLE },
  ...[0.3, 0.2, 0.1].map((z, i) => ({ geometry: new THREE.BoxGeometry(0.3, 0.005, 0.016).rotateX(0.5).translate(0, 0.087 + i * 0.013, z), colour: LACE })),
])

/** Felt boots are thick and round, so the sole and the blade stay below them, in shares of the boot. */
const BELOW_FELT = [0.62, 0.9]

/** Where the skates of a character sit in its rest pose: { bone, matrix } for each foot. */
export function fitSkates({ levels, skeleton, isFelt }) {
  const [wide, long] = isFelt ? BELOW_FELT : [1, 1]
  const { position, part } = levels[0].attributes
  const points = []
  for (let i = 0; i < position.count; i++) {
    if (part.getX(i) !== SHOES || position.getY(i) * REACH > FOOT_TOP) continue
    points.push(new THREE.Vector3().fromBufferAttribute(position, i).multiplyScalar(REACH))
  }
  return ['L', 'R'].map((side) => {
    const [bone, toe] = [`${side}Foot`, `${side}Toe0`].map((name) => skeleton.names.indexOf(name))
    const [ankle, tip] = [bone, toe].map((b) => new THREE.Vector3().setFromMatrixPosition(skeleton.rest[b]))
    const angle = Math.atan2(tip.x - ankle.x, tip.z - ankle.z)
    const straight = new THREE.Matrix4().makeRotationY(-angle)
    const box = new THREE.Box3()
    for (const p of points) if (p.x * ankle.x > 0) box.expandByPoint(p.clone().applyMatrix4(straight))
    const [middle, size] = [box.getCenter(new THREE.Vector3()), box.getSize(new THREE.Vector3())]
    const scale = new THREE.Matrix4().makeScale((size.x + 2 * ROOM) * wide, 1, (size.z + 2 * ROOM) * long).setPosition(middle.x, 0, middle.z)
    return { bone, matrix: new THREE.Matrix4().makeRotationY(angle).multiply(scale) }
  })
}

/** Draws the skates of all people with `skates`, the number of their pair. */
export class Skates {
  fits = new Map()

  constructor(scene, field, most = 48) {
    this.gear = new Gear(skateGeometry(), field, most)
    scene.add(this.gear.mesh)
  }

  update(people) {
    const [person, foot] = [new THREE.Matrix4(), new THREE.Matrix4()]
    for (const p of people) {
      if (p.skates === undefined || !(p.level >= 0) || p.reach > RANGE || !p.character.bake) continue
      if (!this.fits.has(p.character)) this.fits.set(p.character, fitSkates(p.character))
      placeOf(p, person)
      for (const { bone, matrix } of this.fits.get(p.character)) {
        this.gear.put(boneMatrix(p, bone, foot).premultiply(person).multiply(matrix), BOOTS[p.skates % BOOTS.length])
      }
    }
    this.gear.finish()
  }
}
