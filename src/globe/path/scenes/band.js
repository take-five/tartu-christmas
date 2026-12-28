import * as THREE from 'three'
import { MeshBuilder, rgb } from '../../../geo/MeshBuilder.js'
import { boneMatrix, placeOf } from '../../../people/gear/bone.js'
import { rng } from '../../../random.js'
import { Performance } from '../../../scenes/music/Performance.js'
import { STAGE_HIGH } from '../../festive/stands.js'
import { DRUM, TRIANGLE, palmOf } from '../../felt/playing.js'
import { MARCH } from '../../sound/pieces.js'
import { BAND } from '../../wake/districts.js'

const TO = [0.5, -0.866]
const spot = (s, d) => [BAND[0] + TO[1] * s + TO[0] * d, BAND[1] - TO[0] * s + TO[1] * d]
/** Each player with the instrument, whose clip is in felt/playing.js. `phase(beats)` is the place in that clip after some beats of the piece. */
const PLAYERS = [
  // The low notes come on each beat, and the hands take turns.
  { ids: ['m3'], at: spot(-1.35, -0.3), plays: 'drum', phase: (beats) => beats / 2 },
  { ids: ['w6'], at: spot(0, 0.2), plays: 'concertina', phase: (beats) => beats / 4 },
  // The chords come on each second beat.
  { ids: ['w8'], at: spot(1.35, 0), plays: 'triangle', phase: (beats) => (beats + 1) / 2 },
]
/** After this beat no hand strikes again. */
const LAST = 30.4
/** Where the hands stay in a pause: each phase is between two strokes or with closed bellows. */
const RESTS = { drum: 0.25, concertina: 0.02, triangle: 0.4 }
const [RED, CREAM, GOLD, SKIN, WOOD] = ['#b8323c', '#efe0c4', '#e0a63c', '#e6d3b0', '#8a5a36'].map(rgb)
const vec = (...p) => new THREE.Vector3(...p)
const upright = (geometry, x, y, z) => geometry.translate(x, y, z)

/** The instruments in the frame of their player, as forms: { drum, stick, bellows, triangle, beater }. What a hand moves lies along y or x around [0, 0, 0]. */
function forms() {
  const build = (parts) => { const builder = new MeshBuilder(); for (const [geometry, colour] of parts) builder.add(geometry, new THREE.Matrix4(), colour); return builder }
  const [x, y, z] = DRUM.at
  const r = DRUM.radius
  const round = (radius, high, up, colour, sides = 24) => [upright(new THREE.CylinderGeometry(radius, radius, high, sides), x, y + up, z), colour]
  const [ball, bar] = [(size, at, colour) => [upright(new THREE.SphereGeometry(size, 10, 8), ...at), colour], (from, to, size, colour) => [new THREE.TubeGeometry(new THREE.LineCurve3(vec(...from), vec(...to)), 1, size, 6), colour]]
  const corner = (k) => [TRIANGLE.side * 0.577 * Math.sin((k * Math.PI * 2) / 3), TRIANGLE.side * 0.577 * Math.cos((k * Math.PI * 2) / 3) - TRIANGLE.hang, 0]
  return {
    drum: build([
      round(r, 0.34, -0.19, RED), round(r + 0.02, 0.045, -0.045, GOLD), round(r + 0.02, 0.045, -0.34, GOLD), round(r - 0.012, 0.02, -0.01, SKIN),
      // A cord goes up and down between the two rings.
      ...Array.from({ length: 16 }, (_, k) => { const p = (i) => [x + Math.sin((i * Math.PI) / 8) * (r + 0.012), y - (i % 2 ? 0.07 : 0.32), z + Math.cos((i * Math.PI) / 8) * (r + 0.012)]; return bar(p(k), p(k + 1), 0.007, CREAM) }),
      ...[0, 1, 2].map((k) => { const a = k * 2.094; return bar([x + Math.sin(a) * r * 0.75, y - 0.33, z + Math.cos(a) * r * 0.75], [x + Math.sin(a) * r * 0.95, y - DRUM.at[1], z + Math.cos(a) * r * 0.95], 0.024, WOOD) }),
    ]),
    // From the hand to the point that strikes, 1 long. The end of felt has the size of a real one after the scale.
    stick: build([bar([0, -0.3, 0], [0, 0.97, 0], 0.011, WOOD), ball(0.027, [0, 0.93, 0], CREAM)]),
    bellows: build([
      ...[-0.5, 0.5].map((side) => [upright(new THREE.CylinderGeometry(0.115, 0.115, 0.16, 6).rotateZ(Math.PI / 2), side * 0.86, 0, 0), RED]),
      ...Array.from({ length: 11 }, (_, k) => [upright(new THREE.CylinderGeometry(k % 2 ? 0.105 : 0.082, k % 2 ? 0.105 : 0.082, 0.07, 6).rotateZ(Math.PI / 2), -0.35 + k * 0.07, 0, 0), k % 2 ? CREAM : GOLD]),
    ]),
    triangle: build([...[0, 1, 2].map((k) => bar(corner(k), corner(k + 0.94), 0.0085, GOLD)), bar([0, 0, 0], corner(0), 0.004, CREAM)]),
    beater: build([bar([0, -0.25, 0], [0, 1, 0], 0.007, GOLD)]),
  }
}

/** Puts the instruments where the hands of a figure are. All matrices are in the frame of the figure, so its size changes both. */
class Instruments {
  #place = new THREE.Matrix4()
  #grips = new Map()

  constructor(scene, material) {
    const { stick, ...single } = forms()
    this.meshes = { ...Object.fromEntries(Object.entries(single).map(([name, form]) => [name, form.mesh(material)])), leftStick: stick.mesh(material), rightStick: stick.mesh(material) }
    for (const mesh of Object.values(this.meshes)) Object.assign(mesh, { matrixAutoUpdate: false, visible: false })
    scene.add(...Object.values(this.meshes))
  }

  #put(name, matrix) {
    const mesh = this.meshes[name]
    mesh.matrix.multiplyMatrices(this.#place, matrix)
    mesh.matrixWorldNeedsUpdate = true
    mesh.visible = true
  }

  #hand(figure, side, motion = figure.motion) {
    return boneMatrix({ character: figure.character, motion }, figure.character.skeleton.names.indexOf(`${side}Hand`))
  }

  #palm(figure, side) {
    return palmOf(figure.character.skeleton, side).applyMatrix4(this.#hand(figure, side))
  }

  /** A stick lies in a hand so that its end meets `hit` at `phase` of the clip. It keeps this place in the hand. */
  #stick(name, figure, side, hit, phase) {
    if (!this.#grips.has(name)) {
      const clip = `play-${figure.plays}`
      const hand = this.#hand(figure, side, { clip, from: clip, time: phase, fromTime: phase, fade: 1 })
      const palm = palmOf(figure.character.skeleton, side).applyMatrix4(hand)
      const way = vec(...hit).sub(palm)
      const long = way.length()
      this.#grips.set(name, hand.invert().multiply(new THREE.Matrix4().compose(palm, new THREE.Quaternion().setFromUnitVectors(vec(0, 1, 0), way.normalize()), vec(1, long, 1))))
    }
    this.#put(name, this.#hand(figure, side).multiply(this.#grips.get(name)))
  }

  follow(figure) {
    placeOf(figure, this.#place)
    if (figure.plays === 'drum') {
      this.#put('drum', new THREE.Matrix4())
      this.#stick('rightStick', figure, 'R', DRUM.hits.R, 0)
      this.#stick('leftStick', figure, 'L', DRUM.hits.L, 0.5)
    } else if (figure.plays === 'triangle') {
      this.#put('triangle', new THREE.Matrix4().setPosition(this.#palm(figure, 'L')))
      this.#stick('beater', figure, 'R', TRIANGLE.hit, 0)
    } else {
      const [left, right] = ['L', 'R'].map((side) => this.#palm(figure, side))
      const way = left.clone().sub(right)
      this.#put('bellows', new THREE.Matrix4().compose(left.add(right).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(vec(1, 0, 0), way.clone().normalize()), vec(way.length(), 1, 1)))
    }
  }

  hide() {
    for (const mesh of Object.values(this.meshes)) mesh.visible = false
  }
}

/** A small band of animals at the foot of the hill. */
export const band = {
  at: BAND,
  sight: 85,
  cast: PLAYERS.map((one) => ({ ...one, high: STAGE_HIGH, to: [one.at[0] + TO[0], one.at[1] + TO[1]] })),
  prepare({ scene, materials, terrain: { ground } }) {
    const instruments = new Instruments(scene, materials.paint)
    const music = new Performance(MARCH, { near: 8, reach: 90, loudness: 0.5 }, { random: rng(17), first: [0.1, 0.1], pause: [5, 9] })
    const [x, z] = PLAYERS[1].at
    Object.assign(music, { x, y: ground(x, z) + 1.6, z })
    const concerts = []
    return { instruments, music, concerts, rest: () => { concerts.length = 0; instruments.hide() } }
  },
  play({ figures, isAwake, dt, instruments, music, concerts }) {
    if (!isAwake) concerts.length = 0
    else {
      if (!concerts.length) {
        Object.assign(music, { at: null, left: 0.1 })
        concerts.push(music)
      }
      music.update(dt)
    }
    for (const figure of figures) {
      setPose(figure, isAwake ? music : null, dt)
      instruments.follow(figure)
    }
  },
}

/** The hands follow the clock of the music. In a pause they go slowly to their rest. */
export function setPose(figure, music, dt) {
  const { plays, motion } = figure
  const beats = music && music.at !== null ? Math.min(music.at / MARCH.beat, LAST) : null
  const rest = RESTS[plays]
  let time = beats === null ? rest : (((figure.phase(beats) % 1) + 1) % 1)
  if (beats === null && motion.clip === `play-${plays}`) {
    const way = ((((rest - motion.time) % 1) + 1.5) % 1) - 0.5
    time = (motion.time + way * Math.min(1, dt * 3) + 1) % 1
  }
  Object.assign(motion, { clip: `play-${plays}`, from: `play-${plays}`, time, fromTime: time, fade: 1 })
}
