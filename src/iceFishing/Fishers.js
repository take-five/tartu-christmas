import * as THREE from 'three'
import { sipAt } from '../people/moves/fishing.js'
import { advance, createMotion } from '../people/playback.js'
import { Outfit } from '../scenes/wear/Outfit.js'
import { RISE, SEATS } from './sheet.js'

/** Older men in dark warm clothes. The looks are a guess. */
export const WHO = [
  { id: 'm3', scale: 0.98, look: { coat: '#6a7050', hat: '#7f8b96', scarf: '#6e1f2a', trousers: '#33363f', shoes: '#22242a', hair: '#a8a49e', bag: '#1f2126' } },
  { id: 'm6', scale: 1, look: { coat: '#3c5a86', hat: '#a3262a', scarf: '#2b2d33', trousers: '#3a3a3f', shoes: '#2c221c', hair: '#2a1c12', bag: '#1f2126' } },
  { id: 'm8', scale: 0.97, look: { coat: '#96503b', hat: '#2f5a44', scarf: '#7f8b96', trousers: '#2b2b30', shoes: '#1b1715', hair: '#c9c6c0', bag: '#1f2126' } },
]
const [CORK, BLANK, WOOD, REEL, LINE, CUP] = ['#b98d5a', '#c9d2d6', '#a8432f', '#22242a', '#dfe6ea', '#8d959c']
/** The rod in front of the hand, in metres. */
const AHEAD = 0.4
/** The short legs of felt figures did not reach the ice from a box, so they and their boxes are this much lower. */
export const LOWER = 0.31
/** Felt figures have a rod like a toy: this much thicker, and its tip is this far above the hand. A real rod for the ice is too thin to see beside them. */
const TOY = { thick: 3.2, up: 0.5 }
const { sin, cos } = Math

const aimed = (matrix, from, to) => {
  const long = from.distanceTo(to)
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), to.clone().sub(from).divideScalar(long))
  return matrix.compose(from, turn, new THREE.Vector3(1, 1, long))
}

/** Three people who sit at their holes, with their rods and cups. `level` is the height of the river. */
export class Fishers {
  constructor(characters, cloth, level, random) {
    this.level = level
    this.people = WHO.map(({ id, scale, look }, i) => {
      const { x, z, heading } = SEATS[i]
      const character = characters.get(id)
      return {
        character, look, scale, x, z, heading, width: 1, speed: 0, y: level + RISE - (character.isFelt ? LOWER : 0), isGuest: true,
        acts: { walk: 'fish', idle: 'fish', talk: 'fish' },
        motion: createMotion('fish', ((i + random() * 0.6) / WHO.length) * character.clips.fish.duration),
      }
    })
    this.outfit = new Outfit(this.people)
    this.outfit.wearers.forEach((wearer, i) => {
      this.#addRod(wearer, SEATS[i].hole)
      this.#addCup(wearer)
    })
    this.mesh = this.outfit.mesh(cloth)
  }

  #addRod(wearer, [x, z]) {
    const { outfit, level } = this
    const { isFelt } = wearer.person.character
    const thick = isFelt ? TOY.thick : 1
    const [rod, line] = [outfit.bone(), outfit.bone()]
    const part = (geometry, colour, shine = 0) => outfit.shape(geometry, { bones: [[rod, 1]], colour, shine })
    // The rod bone has the length of one metre along +z.
    part(new THREE.CylinderGeometry(0.011 * thick, 0.013 * thick, 0.17, 8).rotateX(Math.PI / 2).translate(0, 0, -0.005), CORK)
    part(new THREE.CylinderGeometry(0.0018 * thick, 0.005 * thick, AHEAD - 0.08, 6).rotateX(Math.PI / 2).translate(0, 0, 0.08 + (AHEAD - 0.08) / 2), isFelt ? WOOD : BLANK, 0.5)
    part(new THREE.CylinderGeometry(0.03, 0.03, 0.018, 14).rotateZ(Math.PI / 2).translate(0, -0.034, 0.1), REEL, 0.3)
    outfit.shape(new THREE.CylinderGeometry(0.0009 * thick, 0.0009 * thick, 1, 4, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), { bones: [[line, 1]], colour: LINE })
    const [tip, water] = [new THREE.Vector3(), new THREE.Vector3(x, level + 0.02, z)]
    outfit.each(() => {
      const grip = wearer.grip('R')
      // The tip bends down a little over the hole.
      tip.set(x, grip.y + (isFelt ? TOY.up : -0.03), z).sub(grip)
      const long = isFelt ? tip.length() : AHEAD
      tip.normalize()
      outfit.matrixOf(rod).compose(grip, new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tip), new THREE.Vector3(1, 1, long / AHEAD))
      aimed(outfit.matrixOf(line), tip.multiplyScalar(long).add(grip), water)
    })
  }

  #addCup(wearer) {
    const { outfit } = this
    const cup = outfit.bone()
    const rows = [[0.001, -0.036], [0.027, -0.036], [0.033, 0.04], [0.03, 0.04], [0.025, 0.02], [0.001, 0.018]]
    outfit.shape(new THREE.LatheGeometry(rows.map(([r, y]) => new THREE.Vector2(r, y)), 14), { bones: [[cup, 1]], colour: CUP, shine: 0.7 })
    const { person } = wearer
    outfit.each(() => {
      const { motion, character, heading } = person
      const sip = sipAt(motion.time / character.clips.fish.duration)
      const turn = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.75 * sip, heading, 0, 'YXZ'))
      outfit.matrixOf(cup).compose(wearer.grip('L').add(new THREE.Vector3(sin(heading), 0, cos(heading)).multiplyScalar(0.004)), turn, new THREE.Vector3(1, 1, 1))
    })
  }

  update(dt) {
    for (const { motion, character } of this.people) advance(motion, character.clips, dt, 0)
    this.outfit.update(dt)
  }
}
