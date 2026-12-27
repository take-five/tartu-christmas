import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { compile, warmUp } from '../render/loading.js'
import { nearestFigures } from './nearest.js'

const PAUSE = 10
/** Models of this many sculptures stay in memory. */
const KEPT = 6

// Old bronze has a dull skin, so it is less of a mirror than new metal.
const BRONZE = { roughness: 0.46, metalness: 0.5 }
const STONE = { roughness: 0.88, metalness: 0 }

function material({ colour, stone }, field) {
  const m = new THREE.MeshStandardMaterial({ color: new THREE.Color(...colour), ...(stone ? STONE : BRONZE) })
  return lit(m, field, {
    vertexPars: 'attribute vec2 cover;\nvarying vec2 vCover;\nvarying vec3 vPlace;',
    vertex: 'vCover = cover; vPlace = position;',
    pars: 'varying vec2 vCover;\nvarying vec3 vPlace;',
    // Dark hollows and lighter ridges show the shape in the weak light of the evening. Stone gets a fine grain.
    surface: /* glsl */ `
      float grain = vnoise( vPlace.xy * 90.0 ) + vnoise( vPlace.zy * 90.0 + 5.0 ) - 1.0;
      diffuseColor.rgb *= vCover.x * vCover.x * ( metalnessFactor > 0.1 ? 1.12 + 0.1 * grain : 1.0 + 0.45 * grain );
      float cap = smoothstep( 0.4, 0.75, vCover.y + 0.35 * ( fbm( vWPos.xz * 9.0 ) - 0.5 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.55, 0.6, 0.71 ), cap );
      metalnessFactor *= 1.0 - cap;
      roughnessFactor = mix( roughnessFactor + 0.12 * ( 1.0 - vCover.x ), 0.85, cap );
      occlusion *= 0.4 + 0.6 * vCover.x;
    `,
  })
}

function geometryOf(arrays) {
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(arrays.position, 3))
  geometry.setAttribute('normal', new THREE.BufferAttribute(arrays.normal, 3))
  geometry.setAttribute('cover', new THREE.BufferAttribute(arrays.cover, 2, true))
  geometry.setIndex(new THREE.BufferAttribute(arrays.index, 1))
  geometry.computeBoundingSphere()
  return geometry
}

/** Draws the statues beside the player with all details. The tiles hold the simple version of each one. */
export class StatueDetails {
  models = new Map()
  materials = new Map()
  meshes = new Map()
  pause = 0

  constructor({ scene, camera, renderer, field, tiles }) {
    Object.assign(this, { scene, camera, renderer, field, tiles })
    this.worker = new Worker(new URL('../tiles/worker.js', import.meta.url), { type: 'module' })
    this.worker.onmessage = ({ data }) => this.receive(data)
  }

  /** Draws two statues of no size behind the cover of the page. In the globe stone and bronze have different shaders. */
  async prepare() {
    const geometry = geometryOf({ position: new Float32Array(9), normal: new Float32Array(9), cover: new Uint8Array(6), index: new Uint32Array(3) })
    const meshes = [true, false].map((stone) => Object.assign(new THREE.Mesh(geometry, this.materialOf({ colour: [1, 1, 1], stone })), { castShadow: true, receiveShadow: true, frustumCulled: false }))
    const group = new THREE.Group().add(...meshes)
    await compile(this.renderer, group, this.camera, this.scene)
    this.scene.add(group)
    await warmUp(meshes)
    group.removeFromParent()
    geometry.dispose()
  }

  receive({ name, arrays }) {
    this.models.set(name, geometryOf(arrays))
  }

  update(eye) {
    if (this.pause-- > 0) return
    this.pause = PAUSE
    const size = (name) => this.models.get(name)?.index?.count / 3 || undefined
    const wanted = nearestFigures(this.tiles.statues(), eye, size, new Set(this.meshes.keys()))
    for (const [figure, mesh] of this.meshes) if (!wanted.includes(figure)) {
      mesh.removeFromParent()
      this.meshes.delete(figure)
      this.exchange(figure, false)
    }
    // One new mesh at a time keeps the upload short.
    const next = wanted.find((f) => !this.meshes.has(f))
    if (next) this.show(next)
  }

  show(figure) {
    const geometry = this.models.get(figure.name)
    if (!geometry) {
      if (geometry === undefined) {
        this.models.set(figure.name, null)
        this.worker.postMessage({ sculpture: figure.name })
      }
      return
    }
    // The last used model goes to the end of the list.
    this.models.delete(figure.name)
    this.models.set(figure.name, geometry)
    const mesh = new THREE.Mesh(geometry, this.materialOf(figure))
    mesh.matrixAutoUpdate = false
    mesh.matrix.fromArray(figure.matrix)
    mesh.castShadow = mesh.receiveShadow = true
    this.meshes.set(figure, mesh)
    compile(this.renderer, mesh, this.camera, this.scene).then(() => {
      if (this.meshes.get(figure) !== mesh) return
      this.scene.add(mesh)
      this.exchange(figure, true)
    })
    this.forget()
  }

  exchange(figure, detailed) {
    figure.detailed = detailed
    this.tiles.figuresChanged(figure)
  }

  forget() {
    const used = new Set([...this.meshes.keys()].map((f) => f.name))
    for (const [name, geometry] of this.models) {
      if (this.models.size <= KEPT) return
      if (!geometry || used.has(name)) continue
      geometry.dispose()
      this.models.delete(name)
    }
  }

  materialOf(figure) {
    const key = `${figure.colour} ${figure.stone}`
    if (!this.materials.has(key)) this.materials.set(key, material(figure, this.field))
    return this.materials.get(key)
  }
}
