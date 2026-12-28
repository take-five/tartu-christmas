import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { rng } from '../../../random.js'
import { Performance } from '../../../scenes/music/Performance.js'
import { STAGE_HIGH } from '../../festive/stands.js'
import { MARCH } from '../../sound/pieces.js'
import { BAND } from '../../wake/districts.js'
import { act } from '../figures.js'

const TO = [0.5, -0.866]
const spot = (s, d) => [BAND[0] + TO[1] * s + TO[0] * d, BAND[1] - TO[0] * s + TO[1] * d]
/** Each player with the thing in the hands. The figures move with clips of other work: they pat a snowman, or hold the notes of a singer. */
const PLAYERS = [
  { ids: ['m3'], at: spot(-1.35, 0.1), does: 'pat', thing: 'drum' },
  { ids: ['w6'], at: spot(0, 0.35), does: 'pose-sing', thing: 'concertina' },
  { ids: ['w8'], at: spot(1.35, 0.1), does: 'talk', thing: 'triangle' },
]
const [RED, CREAM, GOLD, BLUE, SKIN] = ['#b8323c', '#efe0c4', '#e0a63c', '#355f8a', '#e6d3b0'].map(rgb)

/** Simple instruments that stand before the players or hang at them. */
function things(ground) {
  const builder = new MeshBuilder()
  const angle = Math.atan2(...TO)
  const put = (geometry, [x, z], out, y, colour, tilt = 0) => builder.add(geometry, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(tilt, angle, 0, 'YXZ')).setPosition(x + TO[0] * out, ground(...BAND) + STAGE_HIGH + y, z + TO[1] * out), colour)
  const [drum] = PLAYERS.map(({ at }) => at)
  // Beside the face of its player.
  const triangle = spot(1.72, 0.1)
  put(new THREE.CylinderGeometry(0.4, 0.4, 0.5, 20), drum, 0.62, 0.55, RED)
  for (const y of [0.32, 0.78]) put(new THREE.CylinderGeometry(0.43, 0.43, 0.06, 20), drum, 0.62, y, GOLD)
  put(new THREE.CylinderGeometry(0.385, 0.385, 0.03, 20), drum, 0.62, 0.81, SKIN)
  for (let k = 0; k < 3; k++) { const a = k * 2.094; put(new THREE.CylinderGeometry(0.03, 0.03, 0.36, 6).translate(Math.sin(a) * 0.3, 0, Math.cos(a) * 0.3), drum, 0.62, 0.16, CREAM) }
  // The triangle hangs from a small stand.
  put(new THREE.CylinderGeometry(0.02, 0.03, 1.35, 6), triangle, 0.55, 0.68, BLUE)
  put(new THREE.CylinderGeometry(0.17, 0.2, 0.05, 10), triangle, 0.55, 0.03, BLUE)
  put(new THREE.TorusGeometry(0.17, 0.014, 5, 3).rotateZ(Math.PI / 2), triangle, 0.6, 1.14, GOLD)
  return builder
}

/** The bellows of the concertina between two wooden ends. */
function concertina() {
  const builder = new MeshBuilder()
  const part = (x, r, w, colour) => builder.add(new THREE.CylinderGeometry(r, r, w, 6).rotateZ(Math.PI / 2).translate(x, 0, 0), new THREE.Matrix4(), colour)
  for (const x of [-0.5, 0.5]) part(x, 0.15, 0.09, RED)
  for (let k = 0; k < 9; k++) part(-0.4 + k * 0.1, k % 2 ? 0.13 : 0.1, 0.05, k % 2 ? CREAM : GOLD)
  return builder
}

/** A small band of animals at the foot of the hill. */
export const band = {
  at: BAND,
  sight: 85,
  cast: PLAYERS.map((one) => ({ ...one, high: STAGE_HIGH, to: [one.at[0] + TO[0], one.at[1] + TO[1]] })),
  prepare({ scene, materials, terrain: { ground } }) {
    const box = concertina().mesh(materials.paint)
    scene.add(things(ground).mesh(materials.paint), box)
    const music = new Performance(MARCH, { near: 8, reach: 90, loudness: 0.5 }, { random: rng(17), first: [0.1, 0.1], pause: [5, 9] })
    const [x, z] = PLAYERS[1].at
    Object.assign(music, { x, y: ground(x, z) + 1.6, z })
    box.position.set(x + TO[0] * 0.42, ground(...BAND) + STAGE_HIGH + 0.76, z + TO[1] * 0.42)
    box.rotation.y = Math.atan2(...TO)
    box.scale.x = 0.3
    const concerts = []
    return { box, music, concerts, rest: () => { concerts.length = 0 } }
  },
  play({ figures, isAwake, dt, box, music, concerts }) {
    if (!isAwake) return void (concerts.length = 0)
    if (!concerts.length) {
      Object.assign(music, { at: null, left: 0.1 })
      concerts.push(music)
    }
    music.update(dt)
    // The bellows open and close with the notes.
    box.scale.x += (0.3 + 0.32 * music.loud - box.scale.x) * Math.min(1, dt * 9)
    for (const figure of figures) act(figure, music.at === null ? 'idle' : figure.does, dt)
  },
}
