import * as THREE from 'three'
import { Shine } from '../../places/Shine.js'
import { Toy } from '../../places/Toy.js'

/** The pillars between the nave and its north side, [x, z] of their middle. The ghost lives behind them. */
export const PILLARS = [[-452.45, -24], [-446.85, -23.75], [-441.2, -23.45], [-458.05, -24.25]]
/** Where it is from the middle of its pillar, [x, z]: behind it, and beside it, where it looks out. The ring of the dancers stays free. */
export const [BEHIND, BESIDE] = [[0, -1.65], [1.5, -0.9]]
/** Half of its robe with the sleeves, in metres. */
export const WIDE = 0.56
/** A player nearer than this makes it hide, and it comes out only at a pillar that is farther away. */
export const [SHY, SAFE] = [6.2, 7.5]
/** Seconds: behind the pillar, the way out, the time beside it, and the way back, which is quick when somebody comes. */
const [HIDDEN, OUT, STAYS, BACK, FLEES] = [1.6, 1.5, 8, 1.3, 0.4]
const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** Where the ghost is and why, as numbers. `out` is 0 behind the pillar and 1 beside it. */
export class Shy {
  constructor() {
    Object.assign(this, { k: 1, side: 1, stage: 'hidden', clock: 0, out: 0, visits: 0 })
  }

  distance(k, { x, z }) {
    return Math.hypot(PILLARS[k][0] - x, PILLARS[k][1] - z)
  }

  update(dt, player) {
    this.clock += dt
    const near = this.distance(this.k, player)
    if (this.stage === 'hidden') {
      this.out = 0
      if (this.clock < HIDDEN) return
      const free = PILLARS.map((_, k) => k).filter((k) => this.distance(k, player) > SAFE)
      if (!free.length) return
      this.visits++
      // The nearest of the pillars that are far enough, and each second time the one after it.
      free.sort((a, b) => this.distance(a, player) - this.distance(b, player))
      const next = free[this.visits % 2 && free.length > 1 ? 1 : 0]
      this.side = Math.sign(player.x - PILLARS[next][0]) || 1
      Object.assign(this, { k: next, stage: 'out', clock: 0 })
    } else if (this.stage === 'out') {
      this.out = Math.min(1, this.out + dt / OUT)
      if (near < SHY || this.clock > OUT + STAYS) Object.assign(this, { stage: 'back', clock: 0, isAfraid: near < SHY })
    } else {
      this.out = Math.max(0, this.out - dt / (this.isAfraid ? FLEES : BACK))
      if (!this.out) Object.assign(this, { stage: 'hidden', clock: 0 })
    }
  }

  /** Its place [x, z]. It goes around the corner of the pillar in a bow. */
  get at() {
    const [x, z] = PILLARS[this.k]
    const t = soft(this.out)
    return [x + this.side * (BEHIND[0] + (BESIDE[0] - BEHIND[0]) * Math.sin((t * Math.PI) / 2)), z + BESIDE[1] + (BEHIND[1] - BESIDE[1]) * Math.cos((t * Math.PI) / 2)]
  }
}

const [SHEET, SHADE, HABIT, CORD, BLACK, WHITE, PINK, MUG, TEA] = ['#eef2f4', '#cfdbe6', '#7d5a48', '#e3cf9c', '#2c2830', '#ffffff', '#eda29a', '#c4323c', '#7a3a18']

/** A round ghost in the hood of a monk. Its hem has waves and is some way above the snow. */
function body() {
  const toy = new Toy()
  toy.lathe([[0.4, 0], [0.36, 0.25], [0.31, 0.6], [0.27, 0.9], [0.2, 1.08], [0, 1.12]], SHEET, [0, 0, 0], [0, 0, 0], 30)
  for (let k = 0; k < 9; k++) { const a = (k / 9) * Math.PI * 2; toy.ball([Math.sin(a) * 0.32, 0.02, Math.cos(a) * 0.32], [0.12, 0.13, 0.12], k % 2 ? SHEET : SHADE) }
  // The short cape and the hood of a monk.
  toy.lathe([[0.42, 0.72], [0.4, 0.8], [0.3, 1.0], [0.18, 1.12], [0, 1.14]], HABIT)
  toy.ball([0, 1.36, -0.05], [0.35, 0.35, 0.33], HABIT).lathe([[0.18, 0], [0.09, 0.14], [0, 0.24]], HABIT, [0, 1.6, -0.18], [-0.9, 0, 0], 14)
  toy.ball([0, 1.34, 0.09], [0.27, 0.27, 0.245], SHEET)
  toy.add(new THREE.TorusGeometry(0.275, 0.05, 8, 26), HABIT, [0, 1.35, 0.13], [-0.06, 0, 0])
  toy.add(new THREE.TorusGeometry(0.325, 0.026, 6, 26), CORD, [0, 0.58, 0], [Math.PI / 2, 0, 0])
  toy.tube([[0.1, 0.57, 0.33], [0.12, 0.42, 0.37], [0.1, 0.28, 0.38]], 0.022, CORD, 8).ball([0.1, 0.25, 0.38], 0.04, CORD)
  for (const k of [-1, 1]) {
    toy.ball([k * 0.1, 1.37, 0.315], [0.036, 0.052, 0.02], BLACK).ball([k * 0.09, 1.39, 0.334], 0.012, WHITE)
    toy.ball([k * 0.16, 1.275, 0.29], [0.045, 0.03, 0.016], PINK)
  }
  toy.tube([[-0.05, 1.262, 0.327], [0, 1.24, 0.335], [0.05, 1.262, 0.327]], 0.011, BLACK, 8)
  // The left sleeve holds the mug from below.
  return toy.tube([[0.26, 0.9, 0.05], [0.31, 0.76, 0.2], [0.1, 0.8, 0.4]], 0.075, HABIT).ball([0.07, 0.81, 0.42], 0.062, SHEET)
}

/** The mug with the right sleeve. Its joint is at the shoulder. */
function mug() {
  const toy = new Toy()
  toy.tube([[-0.26, 0, 0.05], [-0.31, -0.12, 0.2], [-0.13, -0.06, 0.39]], 0.075, HABIT).ball([-0.1, -0.05, 0.42], 0.062, SHEET)
  toy.lathe([[0, 0], [0.075, 0.005], [0.085, 0.08], [0.085, 0.17], [0.07, 0.17], [0.065, 0.14], [0, 0.14]], MUG, [0, -0.05, 0.45], [0, 0, 0], 18)
  toy.add(new THREE.CylinderGeometry(0.066, 0.066, 0.004, 16), TEA, [0, 0.095, 0.45])
  return toy.add(new THREE.TorusGeometry(0.045, 0.014, 6, 14), MUG, [-0.1, 0.035, 0.45])
}

/** Three small clouds of steam. */
const steam = () => Array.from({ length: 3 }, () => new Toy().ball([0, 0, 0], [1, 1.25, 1], WHITE))

/** A shy ghost of a monk lives in the ruins and drinks tea. It looks out from behind a pillar, hides from a player who comes near, and comes back at another one. It does not sleep like the town, because it is a ghost. */
export const monk = {
  at: [-448, -22],
  sight: 70,
  cast: [],
  prepare({ scene, materials }) {
    const group = new THREE.Group()
    const [robe, arm, ...clouds] = [body(), mug(), ...steam()].map((toy) => toy.mesh(materials.fabric))
    arm.position.set(0, 0.9, 0)
    group.add(robe, arm, ...clouds)
    group.rotation.order = 'YXZ'
    const shine = new Shine([0.34, 0.5, 0.72], 1.7)
    scene.add(group, shine.mesh)
    return { group, arm, clouds, shine, shy: new Shy(), clock: { time: 0 }, rest: () => { group.visible = shine.mesh.visible = false } }
  },
  play({ isAwake, dt, player, walk, group, arm, clouds, shine, shy, clock }) {
    clock.time += dt
    const { time } = clock
    shy.update(dt, player)
    const [x, z] = shy.at
    const floor = walk(x, z, 40)
    const t = soft(shy.out)
    const to = Math.atan2(player.x - x, player.z - z)
    group.visible = true
    group.position.set(x, floor + 0.42 + 0.07 * Math.sin(time * 1.7), z)
    // It leans out to the side first, and then it stands straight.
    group.rotation.set(0.04 * Math.sin(time * 1.1), to, shy.side * 0.32 * Math.sin(t * Math.PI))
    // It becomes small behind its pillar, so that nobody finds it there.
    group.scale.setScalar(1.25 * (0.02 + 0.98 * soft(shy.out * 3)))
    const sip = shy.stage === 'out' ? soft(1 - Math.abs(((shy.clock % 5) - 3.3) / 0.9)) : 0
    arm.rotation.set(-0.42 * sip, 0, 0)
    clouds.forEach((cloud, i) => {
      const age = (time * 0.45 + i / 3) % 1
      cloud.position.set(0.05 * Math.sin(age * 5 + i * 2), 1.08 + age * 0.42, 0.47 + 0.03 * Math.sin(age * 4))
      cloud.scale.setScalar(0.05 * Math.sin(age * Math.PI) * (1 - 0.7 * sip) + 0.001)
    })
    shine.put({ x, y: floor + 1.05, z }, floor, t * (isAwake ? 0.75 : 1))
  },
}
