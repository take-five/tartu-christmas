import * as THREE from 'three'
import { EYES, leaningFront } from '../house/leaningHouse.js'
import { Toy } from './Toy.js'

const LEANING_HOUSE = 30236108
const [LID, BROW, DARK, WHITE, IRIS, LIP, TONGUE] = ['#dca594', '#6b4031', '#3a2228', '#f6efe0', '#4f8f86', '#b5505a', '#d9707a']
/** Seconds after the press: the three knocks end, the lids tremble, the yawn is at its widest and ends, and the eyes are open. */
const [KNOCKED, WIDE, SHUT, OPEN] = [0.75, 1.9, 3.3, 3.9]
const { sin, cos, PI, max, min } = Math
const soft = (t) => { const k = max(0, min(1, t)); return k * k * (3 - 2 * k) }

/** The eyes behind the lids. The lids are nearer to the player. */
function eyes() {
  const toy = new Toy()
  for (const k of [-1, 1]) toy.ball([k * EYES.apart, -0.02, 0.1], [0.86, 0.72, 0.2], WHITE)
  return toy
}

function pupils() {
  const toy = new Toy()
  for (const k of [-1, 1]) toy.ball([k * EYES.apart, -0.05, 0.25], [0.36, 0.38, 0.09], IRIS).ball([k * EYES.apart, -0.05, 0.315], [0.2, 0.22, 0.05], DARK).ball([k * EYES.apart + 0.09, 0.07, 0.355], 0.055, [2, 1.9, 1.7])
  return toy
}

/** The upper lids with their lashes. They hang from the joint at the top of the eyes, and become low when they open. */
function lids() {
  const toy = new Toy()
  for (const k of [-1, 1]) {
    const edge = (a, out) => [k * EYES.apart + cos(a) * out, -0.86 + 0.12 - sin(a) * out * 0.66, 0.2 + 0.26 * max(0, sin(a)) ** 0.5]
    toy.ball([k * EYES.apart, -0.8, 0.14], [0.98, 0.78, 0.3], LID)
    toy.tube(Array.from({ length: 9 }, (_, i) => edge((PI * i) / 8, 0.95)), 0.085, DARK, 20)
    for (const a of [0.47, 1.02, 1.57, 2.12, 2.67]) toy.tube([edge(a, 0.95), edge(a, 1.22), edge(a, 1.5)], 0.06, DARK, 3)
  }
  return toy
}

function brows() {
  const toy = new Toy()
  for (const k of [-1, 1]) toy.tube(Array.from({ length: 7 }, (_, i) => { const t = i / 3 - 1; return [k * EYES.apart + t * 0.85, 1.06 + 0.34 * (1 - t * t), 0.26] }), 0.12, BROW, 12)
  return toy
}

const mouth = () => new Toy().ball([0, 0, 0], [0.8, 0.8, 0.16], '#2a1218').ball([0, -0.36, 0.08], [0.46, 0.34, 0.14], TONGUE).add(new THREE.TorusGeometry(0.8, 0.13, 10, 32), LIP, [0, 0, 0.06])

/** The Leaning House: three knocks on its door, and it yawns and opens its eyes. After that it looks at the player and blinks. */
export function leaningHouse({ city, materials }) {
  const { ground } = city.terrain
  const site = city.landmarks.find(({ id }) => id === LEANING_HOUSE)
  const { front, base, at, leanAt } = leaningFront(site, ground)
  const half = front.length / 2
  const group = new THREE.Group()
  const [white, black, lid, brow, yawn] = [eyes(), pupils(), lids(), brows(), mouth()].map((toy) => toy.mesh(materials.paint))
  group.add(white, black, lid, brow, yawn)
  group.position.set(...at(half, EYES.high, 0.02))
  group.rotation.set(0, Math.atan2(...front.n), leanAt(EYES.high), 'YXZ')
  lid.position.y = 0.86
  yawn.position.set(0, -1.75, 0.78)
  const [fx, , fz] = front.at(half + 0.6, 0, 9.3)
  const foot = { x: fx, y: ground(fx, fz), z: fz }
  const eye = at(half, EYES.high, 0)
  return {
    foot,
    look: [eye[0], base + 7.6, eye[2]],
    meshes: [group],
    update({ since, isAwake, time, dt, isCalm, player }) {
      const t = since ?? (isAwake ? 1e3 : 0)
      // The knocks shake it a little.
      const knock = isCalm || t > KNOCKED + 0.4 ? 0 : 0.03 * sin(t * 40) * max(0, 1 - ((t % 0.25) * 6))
      const yawns = t < SHUT + 0.6 ? soft((t - KNOCKED) / (WIDE - KNOCKED)) * (1 - soft((t - WIDE - 0.5) / (SHUT - WIDE - 0.5))) : 0
      // One look with small eyes, closed again in the yawn, and then wide open.
      const peeps = 0.35 * soft((t - 0.5) / 0.3) * (1 - soft((t - 1) / 0.4))
      const blinks = t > OPEN + 1 && time % 5.1 < 0.16 ? 1 : 0
      const open = max(peeps, soft((t - SHUT + 0.3) / (OPEN - SHUT + 0.3))) * (1 - blinks)
      lid.scale.y = 1 - 0.8 * open
      brow.position.y = 0.32 * max(open, yawns * 1.5) + knock
      group.position.y = eye[1] + knock
      // After the yawn a small round mouth stays, as if it were surprised.
      const rests = soft((t - SHUT) / 0.5) * 0.3
      yawn.visible = yawns + rests > 0.01
      yawn.scale.set(0.35 + 0.65 * yawns + rests * 0.35, max(0.02, 1.2 * yawns + rests * (0.85 + 0.15 * sin(time * 1.4))), 1)
      // The pupils go to the player.
      const [dx, dz] = [player.x - eye[0], player.z - eye[2]]
      const far = Math.hypot(dx, dz) || 1
      const side = -(dx * front.r[0] + dz * front.r[1]) / far
      const goal = [0.3 * side, -0.26 * min(1, 9 / far)]
      black.position.x += (goal[0] - black.position.x) * min(1, dt * 4)
      black.position.y += (goal[1] - black.position.y) * min(1, dt * 4)
    },
  }
}
