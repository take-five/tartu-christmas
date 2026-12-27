import * as THREE from 'three'
import { compile, pause } from '../render/loading.js'
import { mittenMaterial } from './material.js'
import { PLACES } from './places.js'
import { Posts } from './posts.js'
import { mittenShape } from './shape.js'

const [SIGHT, KEEP] = [55, 8]
/** The player can reach it from here, in metres. A post is higher than the snow, so it can be a little farther away. */
const [BEND, REACH] = [1.9, 1.7]
/** The hand comes up when a post is this near. Elsewhere the mitten is in the pocket. */
const READY = 5
/** Seconds of the way from one place to the next. */
const WAY = 0.55
/** The mitten in the hand, from the eyes: right, down and ahead. */
const [HAND, POCKET] = [new THREE.Vector3(0.23, -0.2, -0.5), new THREE.Vector3(0.3, -0.62, -0.42)]
const HAND_TURN = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.35, -0.35, -0.18))
const UP = new THREE.Vector3(0, 1, 0)

const ease = (t) => t * t * (3 - 2 * t)

/**
 * A lost mitten on the snow. The player can pick it up and hang it on the post of a fence, where its owner will see it.
 * `state` is 'lost', 'held' or 'hung'.
 */
export class Mitten {
  state = 'lost'
  mesh = null

  constructor({ renderer, scene, camera, field, city, interactions, random, choice = random.pick(PLACES) }) {
    Object.assign(this, { renderer, scene, camera, field, city, place: choice, posts: new Posts(city), lies: random() * Math.PI * 2 })
    const [x, z] = choice.lost
    this.at = new THREE.Vector3(x, 0, z)
    interactions.add(() => this.offers())
  }

  offers() {
    const { at: { x, z }, state, post } = this
    if (state === 'lost') return this.mesh ? [{ x, z, reach: BEND, text: 'pick up the lost mitten', act: () => this.pickUp() }] : []
    if (state === 'held' && post) return [{ x: post.x, z: post.z, reach: REACH, text: 'hang the mitten on the fence', act: () => this.hang() }]
    return []
  }

  pickUp() {
    this.state = 'held'
    this.#startWay()
  }

  hang() {
    this.state = 'hung'
    this.#startWay()
    const { post, mesh } = this
    this.at.set(post.x, post.y, post.z)
    mesh.geometry = this.shapes.post
    // The mitten leans to the side from which the player came.
    const { x, z } = this.camera.position
    const side = (x - post.x) * post.n[0] + (z - post.z) * post.n[1] > 0 ? 1 : -1
    const [nx, nz] = post.n.map((v) => v * side)
    this.rest = new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), UP, new THREE.Vector3(nx, 0, nz)).setPosition(this.at)
  }

  #startWay() {
    this.from = { position: this.mesh.position.clone(), turn: this.mesh.quaternion.clone() }
    this.moved = 0
    this.mesh.material.uniforms.snow.value = 0
  }

  /** Flat on the snow, along its slope. */
  #layDown() {
    const { ground } = this.city.terrain
    const { x, z } = this.at
    const d = 0.12
    const slope = new THREE.Vector3(ground(x - d, z) - ground(x + d, z), 2 * d, ground(x, z - d) - ground(x, z + d)).normalize()
    const turn = new THREE.Quaternion().setFromUnitVectors(UP, slope)
      .multiply(new THREE.Quaternion().setFromAxisAngle(UP, this.lies))
      .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2))
    this.at.y = ground(x, z) + 0.0115
    // The middle of the hand is at the place, not its edge.
    const middle = new THREE.Vector3(0, -0.13, 0).applyQuaternion(turn).add(this.at)
    this.rest = new THREE.Matrix4().compose(middle, turn, new THREE.Vector3(1, 1, 1))
  }

  update(dt, player) {
    const { state } = this
    const away = state === 'held' ? 0 : Math.hypot(this.at.x - player.x, this.at.z - player.z)
    if (!this.mesh) {
      if (away < SIGHT) this.loading ??= this.#make()
      return
    }
    this.mesh.visible = away < SIGHT + (this.mesh.visible ? KEEP : 0)
    if (!this.mesh.visible) return
    if (state === 'held') this.#hold(dt, player)
    if (state === 'hung' && this.moved < 1) this.#goTo(dt, this.rest)
  }

  async prepare() {
    await (this.loading ??= this.#make())
  }

  hide() {
    this.mesh.visible = false
  }

  /** Each part of the work has a frame of its own, because all of it stops a slow device. */
  async #make() {
    const flat = mittenShape('flat')
    await pause()
    this.shapes = { flat, post: mittenShape('post') }
    await pause()
    this.#layDown()
    const mesh = new THREE.Mesh(this.shapes.flat, mittenMaterial(this.field))
    this.rest.decompose(mesh.position, mesh.quaternion, mesh.scale)
    mesh.receiveShadow = true
    await compile(this.renderer, mesh, this.camera, this.scene)
    this.scene.add(mesh)
    this.mesh = mesh
  }

  #hold(dt, player) {
    this.post = player.free || player.seat ? null : this.posts.nearest(player.x, player.z, READY)
    this.raised = Math.min(1, Math.max(0, (this.raised ?? 1) + (this.post || this.moved < 1 ? dt : -dt) * 1.8))
    const { quaternion } = this.camera
    const place = POCKET.clone().lerp(HAND, ease(this.raised)).applyQuaternion(quaternion).add(this.camera.position)
    this.mesh.visible = this.raised > 0
    this.#goTo(dt, new THREE.Matrix4().compose(place, quaternion.clone().multiply(HAND_TURN), new THREE.Vector3(1, 1, 1)))
  }

  #goTo(dt, matrix) {
    this.moved = Math.min(1, this.moved + dt / WAY)
    const { mesh, from, moved } = this
    matrix.decompose(mesh.position, mesh.quaternion, mesh.scale)
    if (moved === 1) return
    const t = ease(moved)
    const lift = Math.sin(moved * Math.PI) * 0.12
    mesh.position.lerpVectors(from.position, mesh.position.clone(), t)
    mesh.position.y += lift
    mesh.quaternion.slerpQuaternions(from.turn, mesh.quaternion.clone(), t)
  }
}
