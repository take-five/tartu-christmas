import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../geo/MeshBuilder.js'
import { floorUnder, propFrame } from '../../square/propFrame.js'
import { BOOTHS } from '../square/plan.js'
import { SQUARE } from './districts.js'
import { STAGES } from './stages.js'

/** A shutter fills the opening above the counter, in metres. When the booth opens it slides down before the front into the snow. */
const [LONG, LOW, HIGH] = [3.24, 0.9, 2.06]
/** Seconds in which a booth opens, and the wait after the wave has reached it. */
const [OPENS, WAITS] = [0.8, 0.35]
const { wave } = STAGES.find(({ id }) => id === SQUARE.id)
const WOOD = ['#8a7468', '#9a8478', '#7f6c66'].map(rgb)

const ease = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** The closed shutters of the booths in the frozen market, in one draw call. */
export class Shutters {
  constructor(ground, wood) {
    const builder = new MeshBuilder()
    const flat = { r: [1, 0], n: [0, 1], at: (s, y, d) => [s, y, d] }
    for (let i = 0, s = -LONG / 2; s < LONG / 2 - 0.05; i++, s += 0.216) builder.box(flat, s, s + 0.216, LOW, HIGH, 0, 0.03 + 0.012 * (i % 2), WOOD[(i * 5) % 3], { back: true })
    for (const y of [LOW + 0.2, HIGH - 0.25]) builder.box(flat, -LONG / 2, LONG / 2, y, y + 0.1, 0.03, 0.055, WOOD[2])
    this.mesh = builder.mesh(wood)
    const { geometry } = this.mesh
    this.mesh = Object.assign(new THREE.InstancedMesh(geometry, wood, BOOTHS.length), { castShadow: true, receiveShadow: true, frustumCulled: false })
    this.booths = BOOTHS.map(({ u, v, front, length, width }) => {
      const f = propFrame(u, v, ...front)
      const [x, , z] = f.at(0, 0, width / 2 + 0.24)
      return { x, z, y: floorUnder(f, length / 2, width / 2, ground), turn: f.angle, opens: wave.timeAt(Math.hypot(x - SQUARE.from[0], z - SQUARE.from[1])) + WAITS }
    })
  }

  /** `t` is the seconds since the pull of the rope, or Infinity for an open market and 0 for a closed one. */
  update(t) {
    if (t === this.shown) return
    this.shown = t
    this.mesh.visible = t < Infinity
    this.booths.forEach(({ x, y, z, turn, opens }, i) => {
      const down = ease((t - opens) / OPENS) * (HIGH + 0.1)
      this.mesh.setMatrixAt(i, new THREE.Matrix4().makeRotationY(turn).setPosition(x, y - down, z))
    })
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
