import * as THREE from 'three'
import { contactMaterial, REACH } from '../../../people/material.js'
import { loadFigure } from '../figures/load.js'
import { dyesOf, figureMaterial } from '../figures/material.js'

/** From these distances the simpler models are enough, and beyond the last one nothing is drawn, in metres. */
const [NEAR, MIDDLE, FAR] = [8, 40, 130]

/**
 * Figures of felt from Blender with bones of their own. All bones are in the space of the puppet, and nobody is the parent of another:
 * the owner sets the matrix of each one with set(). `rest` maps the name of a bone to its place in the model.
 */
export class FeltPuppet {
  /** The meshes of each figure from near to far. They are empty until `ready` resolves. */
  figures = []

  /**
   * `files` maps the names of the files in public/globe/figures to the names of their bones. `ball` is [height of the middle, radius] around
   * everything that can move, and `spots` is the number of soft shadows on the ground. `prepare(group, textures)` sends both to the GPU before they are drawn. `glow` is the light of lamps, see material.js, and `fades` is false for what the player sees from far away.
   * `dyes` are other colours than those of the picture, see dyesOf(), and `load` is for several puppets that share one file.
   */
  constructor(field, rest, files, { ball: [up, radius], spots = 1, glow, fades = true, dyes = dyesOf(), load = loadFigure, prepare = async () => {} }) {
    Object.assign(this, { rest, glow, fades, dyes, load })
    this.bones = Object.fromEntries(Object.keys(rest).map((name) => [name, Object.assign(new THREE.Bone(), { matrixAutoUpdate: false })]))
    this.sphere = new THREE.Sphere(new THREE.Vector3(0, up, 0), radius)
    this.group = new THREE.Group()
    this.shade = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.4, 1.4).rotateX(-Math.PI / 2), contactMaterial(), spots)
    this.shade.frustumCulled = false
    this.shade.renderOrder = 1
    if (spots) this.group.add(this.shade)
    for (const name of Object.keys(rest)) this.set(name, new THREE.Matrix4().setPosition(rest[name]))
    this.ready = Promise.all(Object.entries(files).map(([file, names]) => this.#load(field, file, names, prepare))).catch((error) => console.warn('A figure is missing:', error))
  }

  async #load(field, file, names, prepare) {
    const { levels, colour, relief } = await this.load(file)
    // The places in the file are shares of REACH.
    const inverses = names.map((name) => new THREE.Matrix4().makeTranslation(...this.rest[name].clone().negate().toArray()).scale(new THREE.Vector3(REACH, REACH, REACH)))
    const skeleton = new THREE.Skeleton(names.map((name) => this.bones[name]), inverses)
    const material = figureMaterial(field, { colour, relief, dyes: this.dyes, glow: this.glow, fades: this.fades })
    const meshes = levels.map((geometry) => {
      const mesh = new THREE.SkinnedMesh(geometry, material)
      mesh.bind(skeleton, new THREE.Matrix4())
      // The bones are in the space of the mesh.
      mesh.bindMode = THREE.DetachedBindMode
      mesh.boundingSphere = this.sphere
      mesh.receiveShadow = true
      return mesh
    })
    const group = new THREE.Group().add(...meshes)
    await prepare(group, [colour, relief])
    for (const mesh of meshes) mesh.visible = false
    this.figures.push(meshes)
    this.group.add(group)
  }

  /** `matrix` is the place and the turn of the joint itself. */
  set(name, matrix) {
    this.bones[name].matrixWorld.copy(matrix)
  }

  /** The middle of the figures moves, so the page knows when they are out of the picture. */
  follow(x, z) {
    this.sphere.center.setX(x).setZ(z)
  }

  /** `distance` is from the player. */
  show(distance) {
    this.group.visible = distance < FAR
    const best = distance < NEAR ? 0 : distance < MIDDLE ? 1 : 2
    for (const meshes of this.figures) meshes.forEach((mesh, level) => { mesh.visible = level === best })
  }
}
