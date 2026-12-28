import * as THREE from 'three'
import { WAY } from '../path/way.js'
import { Line } from '../path/Line.js'
import { ANGEL, DEVIL } from '../wake/districts.js'
import { Shine } from './Shine.js'
import { Toy } from './Toy.js'

const [WOOL, CREAM, GOLD, SKIN, ROSE, HAIR, DARK, BLUE] = ['#f2ecdf', '#e6d6b8', '#e2ac3e', '#e8bd98', '#d9707a', '#c98a3a', '#33262a', '#8fa9c9']
/** Seconds after the press when it wakes, when it takes off, and when it leaves for the next bridge. */
const [WAKES, RISES, LEAVES] = [0.5, 1.3, 3.6]
/** Metres in a second on the way, and how high it flies above the street. */
const [FAST, HIGH] = [7.5, 4.4]
/** It waits for the player here, [x, z], beside Devil's Bridge. */
const WAITS = [-377.5, 119.5]
const soft = (t) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }

/** A peg doll in a dress of felt with scallops and stars. It is about 1.8 m high. */
function body() {
  const toy = new Toy()
  toy.lathe([[0, 0.02], [0.6, 0], [0.64, 0.05], [0.6, 0.12], [0.45, 0.5], [0.3, 0.92], [0.2, 1.14], [0.12, 1.2]], WOOL)
  // Two borders of small round leaves.
  for (const [r, y, count, colour] of [[0.62, 0.1, 18, GOLD], [0.53, 0.33, 16, BLUE]]) for (let k = 0; k < count; k++) { const a = (k / count) * Math.PI * 2; toy.ball([Math.sin(a) * r, y, Math.cos(a) * r], [0.075, 0.09, 0.03], colour, [0, a, 0]) }
  for (let k = 0; k < 9; k++) { const a = -1.1 + k * 0.275; toy.ball([Math.sin(a) * 0.4, 0.62 + 0.08 * (k % 2), Math.cos(a) * 0.4], 0.028, GOLD) }
  toy.ball([0, 1.47, 0], [0.31, 0.32, 0.3], SKIN)
  // Hair of thick wool: rows of rolls around the face, and two buns.
  for (let ring = 0; ring < 4; ring++) for (let k = 0; k < 15; k++) {
    const a = (k / 15) * Math.PI * 2
    const up = 1.5 + ring * 0.085
    const r = Math.sqrt(Math.max(0.01, 0.335 ** 2 - (ring * 0.09) ** 2))
    if (Math.cos(a) > 0.5 && ring < 2) continue
    toy.ball([Math.sin(a) * r, up, Math.cos(a) * r], 0.085, HAIR)
  }
  toy.ball([0, 1.8, 0], [0.2, 0.09, 0.2], HAIR)
  for (const k of [-1, 1]) {
    toy.ball([k * 0.35, 1.5, -0.03], 0.13, HAIR)
    toy.ball([k * 0.115, 1.48, 0.275], [0.032, 0.042, 0.02], DARK)
    toy.ball([k * 0.19, 1.39, 0.24], [0.05, 0.035, 0.02], ROSE)
    // Arms in wide sleeves that hold a star.
    toy.tube([[k * 0.2, 1.1, 0], [k * 0.33, 0.93, 0.17], [k * 0.1, 0.86, 0.38]], 0.085, WOOL)
    toy.ball([k * 0.08, 0.86, 0.41], 0.06, SKIN)
  }
  toy.tube([[-0.07, 1.375, 0.285], [0, 1.35, 0.3], [0.07, 1.375, 0.285]], 0.012, ROSE, 6)
  toy.lathe([[0.1, 0], [0.24, -0.05], [0.27, -0.11], [0.2, -0.09], [0.1, -0.03]], CREAM, [0, 1.19, 0])
  return toy
}

/** What shines on it: the ring over the head and the star in the hands. */
function lights() {
  const toy = new Toy()
  toy.add(new THREE.TorusGeometry(0.24, 0.025, 8, 28), [2, 1.3, 0.45], [0, 1.98, -0.02], [Math.PI / 2 - 0.12, 0, 0])
  const star = Array.from({ length: 10 }, (_, k) => { const [a, r] = [(k * Math.PI) / 5, k % 2 ? 0.075 : 0.17]; return [Math.sin(a) * r, Math.cos(a) * r] })
  return toy.felt(star, 0.05, [1.35, 0.85, 0.28], [0, 0.92, 0.42])
}

/** One wing of three rows of feathers. Its joint is at the back. `k` is -1 or 1 for the side. */
function wing(k) {
  const toy = new Toy()
  for (const [row, count, long, colour] of [[0, 8, 0.92, WOOL], [1, 7, 0.62, CREAM], [2, 5, 0.36, WOOL]]) for (let i = 0; i < count; i++) {
    const t = i / (count - 1)
    const a = 1.35 - t * 2.1
    const from = [k * (0.08 + t * 0.34), 0.2 - 0.28 * t]
    const l = long * (1 - 0.35 * t)
    toy.ball([from[0] + (k * Math.cos(a) * l) / 2, from[1] + (Math.sin(a) * l) / 2, -0.03 + row * 0.035], [l / 2, 0.085, 0.028], colour, [0, 0, k > 0 ? a : Math.PI - a])
  }
  return toy
}

/** The angel sleeps on the railing of Angel's Bridge. It wakes, flies ahead to Devil's Bridge, and lights the way. */
export function angelsBridge({ city, materials }) {
  const { terrain: { walk } } = city
  const high = walk(...ANGEL, 40)
  const group = new THREE.Group()
  const wings = [-1, 1].map((k) => { const mesh = wing(k).mesh(materials.fabric); mesh.position.set(k * 0.1, 1.02, -0.2); return mesh })
  group.add(body().mesh(materials.fabric), lights().mesh(materials.glow), ...wings)
  group.rotation.order = 'YXZ'
  group.scale.setScalar(1.9)
  const shine = new Shine([0.6, 0.36, 0.14], 3.2)
  const line = new Line([ANGEL, ...WAY.devil.slice(4, -2), WAITS])
  const [ex, ez] = WAY.devil[0]
  const sleeps = new THREE.Vector3(ANGEL[0], high + 0.95, ANGEL[1])
  const at = sleeps.clone()
  /** Metres along the way to the next bridge. */
  let s = 0
  let heading = Math.atan2(ex - ANGEL[0], ez - ANGEL[1])
  let away = 0
  const facing = heading
  const angel = {
    high,
    at,
    /** Metres that it moves aside, for a ball that comes. */
    dodge: 0,
    meshes: [group, shine.mesh],
    update({ since, isAwake, time, dt, isCalm, player }) {
      const t = since ?? (isAwake ? 1e3 : 0)
      if (!isAwake) [s, away] = [0, 0]
      else if (since === null && !away) s = line.length
      const up = soft((t - RISES) / 1.6)
      if (isAwake && t > LEAVES) {
        away = 1
        // It does not leave the player far behind.
        const near = line.nearest(player.x, player.z).along
        s = Math.min(line.length, s + FAST * dt * (s - near > 32 ? 0 : 1))
      }
      const [x, z] = line.at(s)
      const flies = soft(s / 6)
      const goal = new THREE.Vector3(x, sleeps.y + up * 1.6, z)
      if (flies) goal.y += (walk(x, z, goal.y - 3) + HIGH - goal.y) * flies
      goal.y += up * 0.25 * Math.sin(time * 1.9)
      if (s === line.length) {
        goal.x += 1.2 * Math.sin(time * 0.7) + angel.dodge * 0.9
        goal.z += 0.8 * Math.cos(time * 0.9)
        goal.y += Math.abs(angel.dodge) * 0.7
      }
      at.lerp(goal, isAwake ? 1 - Math.exp(-dt * 3.2) : 1)
      if (since === null && at.distanceTo(goal) > 30) at.copy(goal)
      const moves = s > 0.5 && s < line.length
      const [nx, nz] = line.at(s + 2)
      const to = moves ? Math.atan2(nx - x, nz - z) : s ? Math.atan2(DEVIL[0] - at.x, DEVIL[1] - at.z) : facing
      heading = isAwake ? heading + Math.atan2(Math.sin(to - heading), Math.cos(to - heading)) * Math.min(1, dt * 3) : facing
      group.position.copy(at)
      const wakes = soft((t - WAKES) / 0.7)
      // It nods in its sleep, and leans ahead in the flight.
      group.rotation.set((1 - wakes) * 0.3 + (moves ? 0.35 : 0), heading, (1 - wakes) * 0.16)
      const beat = isCalm ? 0.1 : Math.sin(time * (moves ? 8 : 6))
      const open = wakes * (0.25 + 0.5 * up * beat)
      wings.forEach((mesh, k) => { mesh.rotation.set(0, (k ? 1 : -1) * ((1 - wakes) * 1.15 - open * 0.8), (k ? 1 : -1) * open * 0.7) })
      shine.put({ x: at.x, y: at.y + 1.2, z: at.z }, walk(at.x, at.z, at.y - 1), wakes * (0.9 + 0.1 * Math.sin(time * 3)))
    },
  }
  return angel
}
