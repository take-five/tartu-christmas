import * as THREE from 'three'
import { rng } from '../../random.js'
import { coatHem, coatRing } from './coat.js'
import { around } from './Wearer.js'
import { hatRing } from './headwear.js'
import { addSkirt } from './skirt.js'

const WHITE = '#f1eee8'
const FLOWERS = ['#f4f0e8', '#efe3d6', '#d9a5a0', '#a3262a']
const LEAF = '#2c4a30'

/** The long skirt of a white wedding dress. It ends just above the ground and hides the feet. */
export function addWeddingDress(outfit, wearer) {
  const hem = coatHem(wearer)
  const waist = wearer.joints.Pelvis.origin.y + 0.1
  const top = Math.max(waist, hem + 0.12)
  addSkirt(outfit, wearer, { top, hem: 0.025, radii: coatRing(wearer, hem, top, 0.035), wide: 0.24, pattern: 'wool', colour: WHITE, repeat: 14, pleat: 0.016 })
}

/** A flower of a few round petals in the frame of a bone. */
function addFlower(outfit, bones, [x, y, z], size, colour, random) {
  outfit.shape(new THREE.IcosahedronGeometry(size, 1).rotateY(random() * 6).scale(1, 0.8, 1).translate(x, y, z), { bones, colour })
}

/** Small white flowers around the back of the hair. */
export function addFlowerBand(outfit, wearer) {
  const ring = hatRing(wearer, 0.075)
  const bones = [[outfit.bodyBone(wearer, 'Head'), 1]]
  const random = rng(4)
  for (let i = 0; i < 22; i++) {
    const angle = 1 + (i / 21) * (Math.PI * 2 - 2)
    const r = around(ring.radii, angle) + 0.002
    const at = [ring.x + Math.sin(angle) * r, ring.base + 0.012 * Math.sin(i * 2.1) + Math.cos(angle) * 0.02, ring.z + Math.cos(angle) * r]
    addFlower(outfit, bones, at, random.range(0.009, 0.015), i % 4 === 3 ? LEAF : '#f4f0e8', random)
  }
}

/** A round bouquet in front of both hands. */
export function addBouquet(outfit, wearer) {
  const bone = outfit.bone()
  const bones = [[bone, 1]]
  const random = rng(9)
  outfit.shape(new THREE.CylinderGeometry(0.02, 0.012, 0.2, 8).translate(0, -0.08, 0), { bones, colour: LEAF })
  outfit.shape(new THREE.CylinderGeometry(0.023, 0.021, 0.07, 10).translate(0, -0.05, 0), { bones, colour: WHITE, shine: 0.3 })
  outfit.shape(new THREE.SphereGeometry(0.085, 12, 8).scale(1, 0.75, 1).translate(0, 0.075, 0), { bones, colour: LEAF })
  const count = 34
  for (let i = 0; i < count; i++) {
    // Even places on the upper part of a ball.
    const up = 1 - (i / count) * 1.35
    const [r, a] = [Math.sqrt(1 - up ** 2), i * 2.4]
    addFlower(outfit, bones, [Math.cos(a) * r * 0.09, 0.075 + up * 0.068, Math.sin(a) * r * 0.09], random.range(0.018, 0.028), random.pick(FLOWERS), random)
  }
  const lean = new THREE.Matrix4().makeRotationX(0.5)
  outfit.each(() => {
    const at = wearer.grip('L').add(wearer.grip('R')).divideScalar(2)
    outfit.matrixOf(bone).makeRotationY(wearer.person.heading).multiply(lean).setPosition(at)
  })
}

/** One flower with a leaf on the left side of the chest. */
export function addButtonhole(outfit, wearer) {
  const { eye } = wearer.person.character
  const chest = wearer.body.filter((b) => b.part === 'coat' && !b.isArm && b.p.z > 0)
  const goal = new THREE.Vector3(0.1, eye - 0.36, 0.3)
  const { p } = chest.reduce((best, b) => (b.p.distanceTo(goal) < best.p.distanceTo(goal) ? b : best))
  const bones = [[outfit.bodyBone(wearer, 'Spine2'), 1]]
  addFlower(outfit, bones, [p.x, p.y, p.z + 0.008], 0.022, '#f4f0e8', rng(2))
  addFlower(outfit, bones, [p.x + 0.012, p.y - 0.026, p.z + 0.004], 0.014, LEAF, rng(3))
}
