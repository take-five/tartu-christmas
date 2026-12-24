import * as THREE from 'three'
import { compile, warmUp } from '../../render/loading.js'
import { BONES, snowmanGeometry } from './shape.js'
import { packedSnow } from './packedSnow.js'
import { ballsAt, jointsAt, rolledAt } from './plan.js'
import { poseSnowman } from './pose.js'
import { onGround } from './sizes.js'
import { trackGeometry, trackMaterial, trackTexture } from './track.js'

/** Metres from which a snowman and the marks around it are drawn. Farther away they are smaller than some pixels. */
const [SEEN, MARKS] = [220, 110]

/** Draws the snowmen of a visit. All of them share one shape. A snowman that does not change costs no work, only its two draw calls. */
export class SnowmenDrawing {
  #drawn = new Map()

  constructor({ scene, field, snowmen, walk, isPlain }) {
    Object.assign(this, { scene, field, snowmen, walk })
    this.geometry = snowmanGeometry({ isPlain })
    this.material = packedSnow(field)
    this.ways = trackTexture()
  }

  update(player) {
    for (const site of this.snowmen.sites) {
      const away = Math.hypot(site.spot.x - player.x, site.spot.z - player.z)
      if (away > SEEN && !this.#drawn.has(site)) continue
      const drawn = this.#drawn.get(site) ?? this.#add(site)
      drawn.man.visible = away < SEEN
      drawn.marks.visible = away < MARKS
      if (away < SEEN && drawn.time !== site.time) this.#change(drawn, site)
    }
  }

  #add(site) {
    const drawn = this.make(site.spot)
    this.#drawn.set(site, drawn)
    this.scene.add(drawn.man, drawn.marks)
    return drawn
  }

  /** The two meshes of one snowman. */
  make({ x, z, heading }) {
    const y = this.walk(x, z, 1e3)
    const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
    const ground = ([right, ahead]) => this.walk(x + ahead * sin - right * cos, z + ahead * cos + right * sin, y + 1) - y
    const bones = BONES.map(() => Object.assign(new THREE.Bone(), { matrixAutoUpdate: false, matrixWorldAutoUpdate: false }))
    const man = Object.assign(new THREE.SkinnedMesh(this.geometry, this.material), { bindMode: THREE.DetachedBindMode, castShadow: true, receiveShadow: true })
    man.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4())
    // The balls are up to 5 m away from the middle before they lie on each other.
    man.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.8, 0), 5.5)
    const state = { rolled: { value: new THREE.Vector2() }, trodden: { value: 0 }, balls: { value: [0, 1, 2].map(() => new THREE.Vector4()) } }
    const marks = Object.assign(new THREE.Mesh(trackGeometry(ground), trackMaterial(this.field, this.ways, state)), { receiveShadow: true })
    for (const mesh of [man, marks]) {
      mesh.position.set(x, y, z)
      mesh.rotation.y = heading
      mesh.updateMatrixWorld()
      mesh.matrixAutoUpdate = false
    }
    return { man, marks, bones: bones.map(({ matrixWorld }) => matrixWorld), state, ground, time: null }
  }

  #change(drawn, { time }) {
    drawn.time = time
    poseSnowman(time, drawn.bones, drawn.ground)
    const { rolled, trodden, balls } = drawn.state
    const { base, middle } = rolledAt(time)
    rolled.value.set(base, middle)
    trodden.value = jointsAt(time)[0]
    for (const [i, { at, y, radius }] of Object.values(ballsAt(time)).entries()) balls.value[i].set(-at[0], at[1], radius, y - onGround(radius))
  }
}

/** Draws one snowman without a size, because the first use of a material takes some tens of milliseconds. */
export async function prepareSnowman(drawing, { renderer, scene, camera }) {
  const { man, marks } = drawing.make({ x: 0, z: 0, heading: 0 })
  for (const mesh of [man, marks]) {
    mesh.matrixWorld.makeScale(0, 0, 0)
    mesh.matrixWorldAutoUpdate = mesh.frustumCulled = mesh.visible = false
    await compile(renderer, mesh, camera, scene)
    scene.add(mesh)
  }
  await warmUp([man, marks])
  scene.remove(man, marks)
  man.skeleton.dispose()
  marks.geometry.dispose()
}
