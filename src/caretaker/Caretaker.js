import * as THREE from 'three'
import { FAR } from '../people/levels.js'
import { advance, createMotion, play } from '../people/playback.js'
import { compile, pause } from '../render/loading.js'
import { Outfit } from '../scenes/wear/Outfit.js'
import { pathGeometry, pathMaterial } from './clearedPath.js'
import { PLACES } from './places.js'
import { addShovel } from './shovel.js'

export const WHO = { id: 'm12', scale: 0.98, look: { coat: '#3a5145', hat: '#c08a2f', scarf: '#3a3a3e', trousers: '#33363f', shoes: '#1b1715', hair: '#3d2a1c', bag: '#1f2126', vest: true } }
/** The shovel is drawn up to this distance, in metres. */
const HELD = 90
/** Rounds of work before a rest. */
const [FEWEST, MOST] = [4, 9]

/** A person in a yellow vest who clears a pavement of the old town with a shovel. Each visit has another place. */
export class Caretaker {
  people = []
  bodies = []
  colliders = []

  constructor({ renderer, scene, camera, field, materials, city, cloth, random, people, choice = random.pick(PLACES) }) {
    Object.assign(this, { renderer, scene, camera, field, materials, cloth, random, place: choice, ground: city.terrain.ground, everybody: people })
  }

  update(dt, player) {
    const [x, z] = this.place.at
    const away = Math.hypot(x - player.x, z - player.z)
    if (away < FAR) this.#arrive()
    if (!this.path) return
    const isNear = away < FAR
    this.people = isNear ? [this.person] : []
    this.path.visible = isNear
    this.shovel.visible = away < HELD
    if (!isNear) return
    this.work(dt)
    if (this.shovel.visible) this.outfit.update(dt)
  }

  prepare() {
    return this.#arrive()
  }

  hide() {
    for (const mesh of [this.shovel, this.path]) if (mesh) mesh.visible = false
  }

  /** Clears some snow, and then has a rest. */
  work(dt) {
    const { motion, character: { clips } } = this.person
    const before = motion.time
    advance(motion, clips, dt, 0)
    if (motion.time >= before) return
    this.left = (this.left ?? this.#rounds()) - 1
    if (this.left === 0) play(motion, 'shovelRest')
    if (this.left < 0) {
      play(motion, 'shovel')
      this.left = this.#rounds()
    }
  }

  #rounds() {
    return Math.floor(this.random.range(FEWEST, MOST))
  }

  async #arrive() {
    const character = this.everybody()?.characters.find(({ id }) => id === WHO.id)
    if (character?.levels) await (this.arriving ??= this.#make(character))
  }

  /** Each part of the work has a frame of its own, because all of it stops a slow device. */
  async #make(character) {
    const { place: { at: [x, z], heading }, ground, random } = this
    this.person = {
      character, look: WHO.look, scale: WHO.scale, width: 1, speed: 0, isGuest: true, x, z, y: ground(x, z), heading,
      acts: { walk: 'shovel', idle: 'shovel', talk: 'shovel' },
      motion: createMotion('shovel', random() * 4),
    }
    const ahead = (d) => ({ x: x + Math.sin(heading) * d, z: z + Math.cos(heading) * d, heading })
    // People walk around the person and around the shovel.
    this.bodies = [this.person, ahead(0.8), ahead(1.5)]
    this.colliders = [{ x, z, r: 0.35 }, { ...ahead(1.15), r: 0.35 }]
    const outfit = new Outfit([this.person])
    await pause()
    addShovel(outfit, outfit.wearers[0])
    const shovel = outfit.mesh(this.cloth)
    await pause()
    const path = new THREE.Mesh(pathGeometry(this.place, ground), pathMaterial(this.field, this.materials))
    path.receiveShadow = true
    for (const mesh of [shovel, path]) {
      await pause()
      await compile(this.renderer, mesh, this.camera, this.scene)
      this.scene.add(mesh)
    }
    Object.assign(this, { outfit, shovel, path })
  }
}
