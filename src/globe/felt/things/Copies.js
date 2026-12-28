import * as THREE from 'three'
import { loadFigure } from '../figures/load.js'
import { dyesOf, figureMaterial } from '../figures/material.js'

/** The simpler models are enough from these distances to the eye, in metres. */
const LEVELS = [7, 26]
/** A level of a model is one draw call. Some more triangles, at most this many for a model, are cheaper than one call for a few copies. */
const SPARE = 10000
/** Everything of a thing is within this distance of its middle, in metres of the model. */
const RADIUS = 1.9
/** The same for a thing that moves, because it can hang below its place or stand above it. */
const AROUND = 3

/** Several of these can use one file. */
const files = new Map()
function shared(file) {
  if (!files.has(file)) files.set(file, loadFigure(file))
  return files.get(file)
}

/** The triangles of each bone of a model. All of them use the same lists of points. */
export function parted(geometry, count) {
  const { skinIndex } = geometry.attributes
  const lists = Array.from({ length: count }, () => [])
  const all = geometry.index.array
  // Each point of a thing has one bone, and it is the first in the list.
  for (let i = 0; i < all.length; i += 3) lists[skinIndex.getX(all[i])].push(all[i], all[i + 1], all[i + 2])
  return lists.map((index) => {
    const part = new THREE.BufferGeometry()
    for (const name of ['position', 'part', 'normal', 'uv', 'ink']) part.setAttribute(name, geometry.attributes[name])
    return part.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1))
  })
}

/** Dark below the thing, and softer from SHADE_EDGE of the way to the end of the square. It is strong, because the snow beside the lamps is very bright. */
const SHADE_EDGE = 0.6
const shadeMaterial = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: 'varying vec2 vUv; varying float vDark; void main() { vDark = instanceMatrix[ 1 ].y; vUv = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }',
  fragmentShader: `varying vec2 vUv; varying float vDark; void main() { float d = min( 1.0, length( max( abs( vUv ) - ${SHADE_EDGE}, 0.0 ) ) / ${(1 - SHADE_EDGE).toFixed(1)} ); gl_FragColor = vec4( 0.012, 0.01, 0.035, 0.85 * vDark * ( 1.0 - d ) * ( 1.0 - d ) ); }`,
})

/** The lamps of the town are brighter than the sun of the globe, so a thing without this stands on the snow like a sticker. */
export function shadeOf(matrices) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry().rotateX(-Math.PI / 2), shadeMaterial(), matrices.length)
  matrices.forEach((matrix, i) => mesh.setMatrixAt(i, matrix))
  return Object.assign(mesh, { renderOrder: 1 })
}

/**
 * Things of felt from Blender without bones, such as presents and small firs. One file holds several models, and each model has many copies. put() moves a copy.
 * It is an encounter as in encounters/loadEncounters.js, so everything is on the GPU before the cover of the page goes away.
 */
export class Copies {
  /**
   * `rest` maps the name of a model to its place in the file, and `dyes` are as for dyesOf(). `places` maps the name of a model to its copies:
   * { at: [x, y, z], turn, size, look: the number of the colour for each of the four slots, sight: nothing is drawn from this distance,
   * close: the share of LEVELS for a small thing }.
   * `shades` are the places of soft dark ground below them, as matrices for a square of 1 m that lies flat. Their height is the strength.
   * `glow` is the light of flames, see material.js. `prepare(group, textures)` sends both to the GPU.
   */
  constructor({ scene, field, camera }, file, { rest, dyes, places, shades = [], glow, prepare }) {
    Object.assign(this, { camera, group: new THREE.Group(), names: Object.keys(rest) })
    this.kinds = this.names.map((name) => {
      const back = new THREE.Matrix4().makeTranslation(...rest[name].clone().negate().toArray())
      return (places[name] ?? []).map(({ at, turn = 0, size = 1, look = [0, 0, 0, 0], sight = Infinity, close = 1 }) => ({
        matrix: new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(size, size, size)).setPosition(...at).multiply(back), back,
        ball: new THREE.Sphere(new THREE.Vector3(at[0], at[1] + size * 0.8, at[2]), RADIUS * size), look, sight, close,
      }))
    })
    this.frustum = new THREE.Frustum()
    this.view = new THREE.Matrix4()
    if (shades.length) this.group.add(shadeOf(shades))
    scene.add(this.group)
    this.ready = this.#load(field, shared(file), { dyes, glow }, prepare)
  }

  async #load(field, file, { dyes, glow }, prepare) {
    const { levels, colour, relief } = await file
    const material = figureMaterial(field, { colour, relief, dyes: dyesOf(dyes), glow, isStill: true })
    const meshes = levels.map((level) => parted(level, this.kinds.length).map((geometry, kind) => {
      const most = Math.max(1, this.kinds[kind].length)
      geometry.setAttribute('look', new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage))
      const mesh = new THREE.InstancedMesh(geometry, material, most)
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      return Object.assign(mesh, { frustumCulled: false, receiveShadow: true })
    }))
    this.group.add(...meshes.flat())
    await prepare(this.group, [colour, relief])
    this.meshes = meshes
  }

  /** Moves copy `i` of a model to a place in the world, a matrix, or hides it with null. */
  put(name, i, matrix) {
    const copy = this.kinds[this.names.indexOf(name)][i]
    copy.isHidden = !matrix
    if (!matrix) return
    copy.matrix.multiplyMatrices(matrix, copy.back)
    copy.ball.center.setFromMatrixPosition(matrix)
    copy.ball.radius = AROUND * matrix.getMaxScaleOnAxis()
  }

  paint(name, i, look) {
    this.kinds[this.names.indexOf(name)][i].look = look
  }

  has(name) {
    return this.kinds[this.names.indexOf(name)].length > 0
  }

  prepare() {
    return this.ready
  }

  hide() {
    this.update()
  }

  update() {
    if (!this.meshes) return
    const { camera, frustum, view } = this
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
    this.kinds.forEach((copies, kind) => {
      const levels = this.meshes.map(() => [])
      for (const copy of copies) {
        if (copy.isHidden) continue
        const far = copy.ball.center.distanceTo(camera.position)
        if (far > copy.sight || !frustum.intersectsSphere(copy.ball)) continue
        levels[LEVELS.filter((from) => far > from * copy.close).length].push(copy)
      }
      const trianglesOf = (level) => this.meshes[level][kind].geometry.index.count / 3
      for (let level = levels.length - 1; level > 0; level--) {
        const [finer, own] = [levels[level - 1], levels[level]]
        if (finer.length && own.length && own.length * (trianglesOf(level - 1) - trianglesOf(level)) < SPARE) finer.push(...own.splice(0))
      }
      levels.forEach((list, level) => {
        const mesh = this.meshes[level][kind]
        mesh.count = list.length
        list.forEach(({ matrix, look }, i) => {
          mesh.setMatrixAt(i, matrix)
          mesh.geometry.attributes.look.setXYZW(i, ...look)
        })
      })
    })
    for (const mesh of this.meshes.flat()) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) mesh.instanceMatrix.needsUpdate = mesh.geometry.attributes.look.needsUpdate = true
    }
  }
}
