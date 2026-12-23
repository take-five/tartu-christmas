import * as THREE from 'three'
import { insideOf } from '../../bus/place.js'
import { SIZE } from '../size.js'
import { FLAME } from './material.js'

/** The patch is a grid around the horse and the carriage, in metres before and behind the front axle and to each side. */
const [AHEAD, BEHIND, SIDE] = [5.4, 4.4, 2.6]
const [ROWS, COLUMNS] = [25, 14]
/** Height above the ground. */
const LIFT = 0.025

const soft = (t) => {
  const s = Math.max(0, Math.min(1, t))
  return s * s * (3 - 2 * s)
}
/** How dark the ground is below a body: 1 in its middle and 0 at `reach` beside it. */
const below = ([right, back], half, front, rear, reach) => {
  const away = Math.hypot(Math.max(0, Math.abs(right) - half), Math.max(0, front - back, back - rear))
  return 1 - soft(away / reach)
}

/**
 * The shade below the horse and the carriage, and the light of the lanterns on the ground. It lies on the real ground, so that it has
 * no edge on a slope. One transparent mesh does both: the colour is added, and the fourth number makes the ground darker.
 */
export class GroundShade {
  constructor(terrain) {
    this.terrain = terrain
    const count = (ROWS + 1) * (COLUMNS + 1)
    const geometry = new THREE.BufferGeometry()
    this.position = new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    this.colour = new THREE.BufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage)
    geometry.setAttribute('position', this.position).setAttribute('color', this.colour)
    const index = []
    for (let i = 0; i < ROWS; i++) for (let k = 0; k < COLUMNS; k++) {
      const a = i * (COLUMNS + 1) + k
      index.push(a, a + COLUMNS + 1, a + 1, a + 1, a + COLUMNS + 1, a + COLUMNS + 2)
    }
    geometry.setIndex(index)
    const material = new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide, forceSinglePass: true,
      blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    })
    this.mesh = Object.assign(new THREE.Mesh(geometry, material), { frustumCulled: false, renderOrder: 1 })
  }

  /** `places` come from Track.at(), and `lanterns` are the places of the flames. */
  update({ horse, axle, coach }, lanterns) {
    const { position, colour, terrain } = this
    const fx = coach.dx + horse.dx
    const fz = coach.dz + horse.dz
    const size = Math.hypot(fx, fz)
    const [dx, dz] = [fx / size, fz / size]
    for (let i = 0, n = 0; i <= ROWS; i++) for (let k = 0; k <= COLUMNS; k++, n++) {
      const [far, side] = [AHEAD - ((AHEAD + BEHIND) * i) / ROWS, (2 * k / COLUMNS - 1) * SIDE]
      const [x, z] = [axle.x + dx * far - dz * side, axle.z + dz * far + dx * side]
      const y = terrain.walk(x, z, terrain.ground(x, z) + 0.3)
      position.setXYZ(n, x, y + LIFT, z)
      const edge = i === 0 || k === 0 || i === ROWS || k === COLUMNS ? 0 : 1
      const dark = Math.max(0.55 * below(insideOf(horse, x, z), 0.12, -0.3, 1.5, 0.75), 0.6 * below(insideOf(coach, x, z), 0.45, -SIZE.wheelbase / 2, SIZE.wheelbase / 2 + 0.3, 0.85)) * edge
      let light = 0
      for (const l of lanterns) {
        const [ax, ay, az] = [l.x - x, l.y - y, l.z - z]
        const d2 = ax * ax + ay * ay + az * az
        light += (ay / Math.sqrt(d2)) / d2
      }
      light = Math.max(0, light * 0.3 - 0.012) * edge * (1 - dark * 0.8)
      colour.setXYZW(n, FLAME[0] * light, FLAME[1] * light, FLAME[2] * light, dark)
    }
    position.needsUpdate = colour.needsUpdate = true
  }
}
