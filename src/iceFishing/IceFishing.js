import * as THREE from 'three'
import { LightList } from '../light/LightList.js'
import { FAR } from '../people/levels.js'
import { compile, pause } from '../render/loading.js'
import { Fishers, LOWER, WHO } from './Fishers.js'
import { Pieces, addIce } from './iceMesh.js'
import { iceMaterial } from './material.js'
import { SEATS } from './sheet.js'
import { LIGHT, addThings, obstacles } from './things.js'

/** The ice is made and drawn within this distance. From Rahu sild it is about 180 m away. */
const SIGHT = 420
/** Rods and cups are smaller than a pixel beyond this distance. */
const HELD = 60
const [X, Z] = [SEATS[1].x, SEATS[1].z]

/** Three people who fish on a strip of ice at the bank of the Emajõgi. */
export class IceFishing {
  people = []
  bodies = []
  colliders = []

  constructor({ renderer, scene, camera, field, materials, city, cloth, random, people }) {
    Object.assign(this, { renderer, scene, camera, field, materials, cloth, random, level: city.terrain.level, everybody: people })
  }

  update(dt, { x, z }) {
    const away = Math.hypot(x - X, z - Z)
    if (away < SIGHT) this.making ??= this.#makeIce()
    if (this.ice) this.ice.visible = away < SIGHT
    if (this.ice && !this.isLit) this.#light()
    if (away < FAR) this.#callFishers()
    const { fishers } = this
    this.people = fishers && away < FAR + 10 ? fishers.people : []
    if (!this.people.length) return
    fishers.mesh.visible = away < HELD
    fishers.update(dt)
  }

  async prepare() {
    await Promise.all([this.making ??= this.#makeIce(), this.#callFishers()])
  }

  hide() {
    for (const mesh of [this.ice, this.fishers?.mesh]) if (mesh) mesh.visible = false
  }

  #light() {
    this.isLit = true
    const lamp = new LightList()
    const { at: [x, z], height } = LIGHT
    lamp.add(x, this.level + height, z, '#ffb265', 9, 11)
    this.field.addLights('ice-fishing', lamp.lights)
  }

  /** Each part of the work has a frame of its own, because all of it makes a picture late. */
  async #makeIce() {
    const pieces = new Pieces(this.level)
    addIce(pieces)
    await pause()
    addThings(pieces, this.everybody()?.characters?.some((c) => c.isFelt) ? LOWER : 0)
    await pause()
    const ice = new THREE.Mesh(pieces.geometry(), iceMaterial(this.field, this.materials))
    ice.receiveShadow = true
    await compile(this.renderer, ice, this.camera, this.scene)
    this.scene.add(ice)
    this.ice = ice
    this.colliders = obstacles()
  }

  /** The people come after their characters are loaded. */
  async #callFishers() {
    if (this.calling) return this.calling
    const characters = new Map((this.everybody()?.characters ?? []).map((c) => [c.id, c]))
    if (!WHO.every(({ id }) => characters.get(id)?.levels)) return
    await (this.calling = this.#make(characters))
  }

  async #make(characters) {
    const fishers = new Fishers(characters, this.cloth, this.level, this.random)
    await compile(this.renderer, fishers.mesh, this.camera, this.scene)
    this.scene.add(fishers.mesh)
    this.fishers = fishers
  }
}
