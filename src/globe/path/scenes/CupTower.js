import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'

const [FEWEST, MOST] = [2, 9]
/** The cups are larger than real ones, because the player has to count them from the street. */
const [HIGH, WIDE] = [0.17, 0.15]
/** The booth behind them is red. */
const [GOLD, CREAM] = ['#dd9f2c', '#f0e6d2'].map(rgb)

/** The empty cups after one more drink. Each cup of the bear stays, and the fox takes two back for every other guest. Without a number it is the start. */
export const countAfter = (count = FEWEST, isBear = null) => (isBear === null ? count : isBear ? Math.min(MOST, count + 1) : Math.max(FEWEST, count - 2))

/** One cup upside down. The pale rim shows where the next one begins. */
function cup() {
  const builder = new MeshBuilder()
  const at = (x, y) => new THREE.Matrix4().makeTranslation(x, y, 0)
  builder.add(new THREE.CylinderGeometry(WIDE * 0.76, WIDE, HIGH * 0.94, 12), at(0, HIGH / 2), GOLD)
  builder.add(new THREE.CylinderGeometry(WIDE * 1.03, WIDE * 1.03, HIGH * 0.24, 12), at(0, HIGH * 0.12), CREAM)
  builder.add(new THREE.TorusGeometry(HIGH * 0.28, 0.02, 5, 9), at(WIDE * 1.02, HIGH * 0.5), GOLD)
  return builder.geometry()
}

/** The tower of empty cups beside a guest who drinks too much, in one draw call. */
export class CupTower {
  #matrix = new THREE.Matrix4()
  #turn = new THREE.Quaternion()

  constructor(material) {
    this.mesh = Object.assign(new THREE.InstancedMesh(cup(), material, MOST), { castShadow: true, frustumCulled: false, visible: false })
  }

  /** A higher tower leans more from side to side. Without `seconds` it stands still. */
  show(count, seconds) {
    const { mesh } = this
    mesh.visible = true
    const lean = 0.012 * count * Math.sin(seconds * 2.3)
    for (let k = 0; k < MOST; k++) {
      const size = k < count ? 1 : 0
      this.#turn.setFromEuler(new THREE.Euler(0, k * 2.1, lean * 0.5))
      mesh.setMatrixAt(k, this.#matrix.compose(new THREE.Vector3(lean * k * k * 0.05 + 0.018 * Math.sin(k * 4), k * HIGH, 0.018 * Math.cos(k * 3)), this.#turn, new THREE.Vector3(size, size, size)))
    }
    mesh.instanceMatrix.needsUpdate = true
  }
}
