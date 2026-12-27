import * as THREE from 'three'
import { compile, pause } from '../render/loading.js'
import { BONES, PIVOTS } from './buildCat.js'
import { CatMind } from './CatMind.js'
import { catMaterial, innerUniforms, nicheMaterial } from './material.js'
import { BOARD, candleZ, nicheMesh, roomMesh } from './niche.js'
import { SKULL } from './sculpture.js'
import { WINDOWS } from './windows.js'

/** The window is changed at the first distance, where it is a few pixels high. The cat is made and drawn at the second one. In metres. */
const [ROOM, CAT] = [160, 45]
/** The window keeps its cat this much farther, so that nothing changes twice at one place. */
const KEEP = 12
/** The body looks a little to the side, and the head turns back to the street. */
const [TURN, BACK] = [0.42, -0.235]
/** The cat model is a little small for a tom cat. */
const SIZE = 1.06

/** Colours of the hair and of the eyes. */
const LOOKS = [
  { base: '#8f7a62', dark: '#2a211b', iris: ['#b9a03a', '#5f7a2c'] },
  { base: '#b98f66', dark: '#8a5836', iris: ['#c98a2a', '#8f5a16'] },
  { base: '#8d8a86', dark: '#2c2b2d', iris: ['#a7b04a', '#4f7a3a'] },
]

const place = new THREE.Vector3()

/** A cat between candles in one window of the old town. Each visit has another window and another cat. */
export class WindowCat {
  constructor({ renderer, scene, camera, field, materials, random, choice = random.pick(WINDOWS) }) {
    Object.assign(this, { renderer, scene, camera, field, materials, random, window: choice, look: random.pick(LOOKS) })
    const { at, out: [nx, nz], size: [, h] } = choice
    this.foot = [at[0], at[1] - h / 2, at[2]]
    this.inner = innerUniforms()
    this.inner.inwards.value.set(-nx, 0, -nz)
    this.group = new THREE.Group()
    this.group.matrixAutoUpdate = false
    this.group.matrix.makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition(...this.foot)
    this.group.updateMatrixWorld(true)
    this.mind = new CatMind(random)
  }

  update(dt, { x, z, camera }) {
    const away = Math.hypot(x - this.foot[0], z - this.foot[2])
    if (!this.room && away < ROOM) this.opening = this.#openRoom()
    if (this.room && away > ROOM + KEEP) this.#closeRoom()
    if (this.room && !this.loading && away < CAT) this.loading = this.#bringCat()
    const { cat } = this
    if (!cat) return
    cat.visible = away < CAT + (cat.visible ? KEEP / 4 : 0)
    if (!cat.visible) return
    this.#lightCandles(dt)
    // From the head of the cat, in the directions of its body.
    place.copy(camera.position)
    cat.worldToLocal(place).sub(this.skull)
    this.#move(this.mind.update(dt, place.toArray()))
  }

  async prepare() {
    if (!this.room) this.opening = this.#openRoom()
    await (this.loading ??= this.#bringCat())
  }

  /** The window shows its usual picture until the player is near. */
  hide() {
    this.#closeRoom()
  }

  /** Makes one thing in each frame. The window opens when the shaders are ready, because to wait for them took 54 ms. */
  async #openRoom() {
    const { group, window, materials, field, inner } = this
    const room = (this.room = roomMesh(window, materials.window))
    await pause()
    if (this.room !== room) return
    this.niche = nicheMesh(window, nicheMaterial(field, inner))
    await pause()
    if (this.room !== room) return
    this.flames = this.#flameMesh(window)
    group.add(this.room, this.niche, this.flames)
    for (const mesh of group.children) mesh.updateMatrixWorld(true)
    this.#lightCandles(0)
    await compile(this.renderer, group, this.camera, this.scene)
    if (this.room !== room) return
    this.scene.add(group)
    const { at, out: [nx, nz], size: [w, h] } = window
    const half = new THREE.Vector3(Math.abs(nz) * w + Math.abs(nx) * 0.12, h, Math.abs(nx) * w + Math.abs(nz) * 0.12).divideScalar(2).addScalar(0.03)
    const { low, high } = materials.window.userData.opened
    low.value.set(...at).sub(half)
    high.value.set(...at).add(half)
  }

  #closeRoom() {
    const { room, niche, flames, cat, group } = this
    for (const mesh of [room, niche, flames, cat]) mesh?.geometry.dispose()
    for (const mesh of [niche, flames, cat]) mesh?.material.dispose()
    cat?.skeleton.dispose()
    group.clear()
    group.removeFromParent()
    const { low, high } = this.materials.window.userData.opened
    low.value.setScalar(1)
    high.value.setScalar(-1)
    this.room = this.niche = this.flames = this.cat = this.loading = null
  }

  #flameMesh({ candles }) {
    const profile = [[0, 0], [0.0028, 0.002], [0.0042, 0.007], [0.0036, 0.014], [0.0018, 0.022], [0, 0.029]].map((p) => new THREE.Vector2(...p))
    const geometry = new THREE.LatheGeometry(profile, 10)
    const colours = profile.length
    const { position } = geometry.attributes
    const colour = new Float32Array(position.count * 3)
    // The foot of a flame is blue and weak.
    for (let i = 0; i < position.count; i++) new THREE.Color(...(i % colours < 2 ? [0.5, 0.4, 0.7] : [3.4, 1.9, 0.75])).toArray(colour, i * 3)
    geometry.setAttribute('color', new THREE.BufferAttribute(colour, 3))
    const mesh = new THREE.InstancedMesh(geometry, new THREE.MeshBasicMaterial({ vertexColors: true }), candles.length)
    mesh.frustumCulled = false
    return mesh
  }

  #lightCandles(dt) {
    this.burnt = (this.burnt ?? 0) + dt
    const { window: { candles }, burnt, flames, group } = this
    const m = new THREE.Matrix4()
    candles.forEach(([x, height], i) => {
      const flicker = 1 + 0.07 * Math.sin(burnt * 7.3 + i * 2) * Math.sin(burnt * 3.1 + i) + 0.04 * Math.sin(burnt * 17 + i * 5)
      const [y, z] = [BOARD + height + 0.008, candleZ(x)]
      const lean = 0.05 * Math.sin(burnt * 2.3 + i * 3)
      flames.setMatrixAt(i, m.makeRotationZ(lean).scale(place.set(1, flicker, 1)).setPosition(x, y, z))
      place.set(x, y + 0.014, z).applyMatrix4(group.matrixWorld)
      this.inner.flames.value[i].set(place.x, place.y, place.z, flicker)
    })
    flames.instanceMatrix.needsUpdate = true
  }

  async #bringCat() {
    const worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' })
    const arrays = await new Promise((done, failed) => Object.assign(worker, { onmessage: ({ data }) => done(data), onerror: failed })).finally(() => worker.terminate())
    if (!this.room) return
    const geometry = new THREE.BufferGeometry().setIndex(new THREE.BufferAttribute(arrays.index, 1))
    for (const [name, size] of Object.entries({ position: 3, normal: 3, coat: 4, kind: 1, skinIndex: 4, skinWeight: 4 })) geometry.setAttribute(name, new THREE.BufferAttribute(arrays[name], size))
    const cat = new THREE.SkinnedMesh(geometry, catMaterial(this.field, this.inner, this.look))
    const bones = Object.fromEntries(BONES.map((name) => [name, Object.assign(new THREE.Bone(), { name })]))
    for (const [name, parent] of Object.entries({ chest: 'ground', head: 'chest', earL: 'head', earR: 'head', tail1: 'ground', tail2: 'tail1', tail3: 'tail2', tail4: 'tail3' })) {
      bones[parent].add(bones[name])
      bones[name].position.fromArray(PIVOTS[name].map((v, i) => v - PIVOTS[parent][i]))
    }
    cat.add(bones.ground)
    cat.position.set(this.window.cat, BOARD, BACK)
    cat.rotation.y = TURN
    cat.scale.setScalar(SIZE)
    cat.updateMatrixWorld(true)
    cat.bind(new THREE.Skeleton(Object.values(bones)))
    cat.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.2, 0), 0.4)
    this.bones = bones
    this.skull = new THREE.Vector3(...SKULL)
    this.#move(this.mind.pose)
    await compile(this.renderer, cat, this.camera, this.scene)
    // The cat stands between the candles, so they come first.
    await this.opening
    if (!this.room) return
    this.group.add(cat)
    cat.updateMatrixWorld(true)
    this.cat = cat
  }

  #move({ yaw, pitch, roll, gaze, lids, earL, earR, tail, breath }) {
    const { bones } = this
    bones.chest.scale.set(1 + breath * 0.022, 1 + breath * 0.008, 1 + breath * 0.026)
    bones.head.rotation.set(pitch, yaw, roll, 'YXZ')
    bones.earL.rotation.set(0, earL, 0)
    bones.earR.rotation.set(0, earR, 0)
    tail.forEach((angle, i) => { bones[`tail${i + 1}`].rotation.y = angle })
    const { uniforms } = this.cat?.material ?? {}
    if (!uniforms) return
    uniforms.lids.value = lids
    uniforms.gaze.value.set(...gaze)
  }
}
