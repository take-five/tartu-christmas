import * as THREE from 'three'
import { CRUMBS } from '../stories/Flight.js'

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0)
const SNOW = '#ffffff'
/** The radius of a ball, in metres. */
const SIZE = 0.05

/** A lump of snow with a rough surface. */
function lump(radius, detail) {
  const form = new THREE.IcosahedronGeometry(radius, detail)
  const { position } = form.attributes
  const p = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    p.multiplyScalar(1 + 0.1 * Math.sin(p.x * 160 + p.y * 90) * Math.sin(p.z * 130))
    position.setXYZ(i, p.x, p.y, p.z)
  }
  return form
}

/** The balls of a child in SnowballStory.js: the one in the hands or in the air, and the one that the player throws. */
export function addSnowballs(outfit, wearer, child) {
  const make = () => {
    const [ball, ...crumbs] = Array.from({ length: CRUMBS + 1 }, () => outfit.bone())
    outfit.shape(lump(SIZE, 2), { bones: [[ball, 1]], colour: SNOW })
    crumbs.forEach((bone, i) => outfit.shape(lump(SIZE * (0.28 + 0.07 * (i % 4)), 0), { bones: [[bone, 1]], colour: SNOW }))
    return { ball, crumbs }
  }
  const [own, other] = [make(), make()]
  const p = new THREE.Vector3()
  const show = ({ ball, crumbs }, flight) => {
    const matrix = outfit.matrixOf(ball)
    if (flight?.state === 'flies') matrix.makeRotationX(flight.age * 9).setPosition(flight.at)
    else matrix.copy(HIDDEN)
    crumbs.forEach((bone, i) => {
      const crumb = outfit.matrixOf(bone)
      if (flight?.state !== 'breaks') return crumb.copy(HIDDEN)
      const size = flight.crumb(i, p)
      return crumb.makeScale(size, size, size).setPosition(p)
    })
  }
  outfit.each(() => {
    show(own, child.ball)
    show(other, child.got)
    if (!child.holds) return
    const at = wearer.grip('R')
    // Two hands press the snow before the throw.
    if (child.act === 'scoops') at.add(wearer.grip('L')).divideScalar(2)
    outfit.matrixOf(own.ball).makeTranslation(at)
  })
}
