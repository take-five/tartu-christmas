import * as THREE from 'three'
import { piecesOf, sortBlocks } from './blocks.js'

/** Lamps, falling snow and icicles reach a little out of the box of their mesh, in metres. */
const MARGIN = 1.5

/**
 * three.js draws a mesh whole when the sphere around it is in view. A tile is 128 m wide, so its sphere reaches far behind the player,
 * and in Küütri street a third of the triangles were behind the camera. This draws only the blocks of a mesh that are in view, see blocks.js.
 * The shadow map still gets all of them.
 */
export class BoxCulling {
  /** What changes for this picture: the mesh, how it was, and how it is drawn. */
  #changes = []
  #frustum = new THREE.Frustum()
  #matrix = new THREE.Matrix4()
  #box = new THREE.Box3()
  #hasShadows = false

  /** `meshes()` gives meshes that stand still. They have `userData.blocks`, and perhaps `userData.spans` as in tiles/Tiles.js. */
  constructor(scene, meshes) {
    this.meshes = meshes
    scene.onBeforeRender = (renderer, _, camera) => {
      if (!this.#hasShadows) this.#wrap(renderer.shadowMap)
      this.#choose(camera)
    }
    scene.onAfterRender = () => {
      this.#set('before')
      this.#changes = []
    }
  }

  #choose(camera) {
    this.#frustum.setFromProjectionMatrix(this.#matrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth)
    const isSeen = ([low, high]) => {
      this.#box.min.fromArray(low)
      this.#box.max.fromArray(high)
      return this.#frustum.intersectsBox(this.#box.expandByScalar(MARGIN))
    }
    this.#changes = []
    for (const mesh of this.meshes()) {
      const { geometry, material, visible, userData: { blocks, spans = [] } } = mesh
      if (!visible || !this.#frustum.intersectsObject(mesh)) continue
      const gaps = spans.filter(({ figure }) => figure.detailed).map(({ span }) => span)
      const pieces = piecesOf(blocks, isSeen, geometry.index.count, gaps)
      this.#changes.push({
        mesh,
        before: { visible, material, groups: geometry.groups },
        now: { visible: pieces.length > 0, material: [material].flat(), groups: pieces.map(([start, end]) => ({ start, count: end - start, materialIndex: 0 })) },
      })
    }
    this.#set('now')
  }

  #set(when) {
    for (const { mesh, [when]: { visible, material, groups } } of this.#changes) {
      Object.assign(mesh, { visible, material })
      mesh.geometry.groups = groups
    }
  }

  /** The renderer draws the shadows after it has chosen what is in view. What is behind the player can have its shadow in view. */
  #wrap(shadowMap) {
    this.#hasShadows = true
    const { render } = shadowMap
    shadowMap.render = (...all) => {
      this.#set('before')
      render.apply(shadowMap, all)
      this.#set('now')
    }
  }
}

/** The meshes for BoxCulling: those of the square, which stand in the scene before the story comes, and those of the tiles, which come and go. */
export function standing(scene, materials) {
  const known = new Set(Object.values(materials))
  const square = []
  scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.parent.isGroup && o.geometry.index && known.has(o.material)) square.push(o) })
  for (const { geometry: { attributes: { position }, index }, userData } of square) {
    userData.blocks = sortBlocks({ position: position.array, index: index.array })
    // The page can have drawn it already.
    index.needsUpdate = true
  }
  const sorted = square.filter(({ userData }) => userData.blocks)
  return () => [...sorted.filter(({ parent }) => parent?.visible), ...scene.children.filter(({ userData }) => userData.blocks)]
}
