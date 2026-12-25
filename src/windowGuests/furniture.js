import * as THREE from 'three'
import { MeshBuilder, rgb } from '../geo/MeshBuilder.js'
import { lit } from '../light/LightField.js'
import { contactMaterial } from '../people/material.js'
import { COVER } from '../rooms/covers.js'
import { disc, lathe, lump } from '../rooms/shapes.js'
import { TOPS } from './layout.js'

/** The shadows of people outdoors are a little blue, which one sees on a dark red floor. */
function shadowMaterial() {
  const material = contactMaterial()
  material.fragmentShader = material.fragmentShader.replace('0.004, 0.006, 0.012', '0.004, 0.002, 0.001')
  return material
}

/** The most pieces of one kind in all open rooms. */
const CAPACITY = 64
/** The things on a table are made for this one. */
const TOP = TOPS.table
const CHAIRS = ['chair', 'shellChair', 'velvetChair']
/** The wood and the cloth of a place are a little lighter or darker than those of the next one. */
const TINTS = ['#ffffff', '#d9cfc4', '#b9a899', '#cfc6c9']
/** The diameters of the soft shadows below a table and a chair. */
const [WIDE, NARROW] = [1.1, 0.75]

const [WAX, CLEAR] = ['#e9dcc0', '#8f979b'].map(rgb)
/** Colours above 1 are light. */
const FLAME = [4.5, 2.6, 1]
/** The frame of a thing at the origin. */
const HERE = { r: [1, 0], n: [0, 1], at: (s, y, d = 0) => [s, y, d] }

const THINGS = {
  candle(b) {
    lathe(b, HERE, [[0.028, 0], [0.032, 0.012], [0.036, 0.07], [0.033, 0.07], [0.029, 0.014], [0, 0.012]], [0, TOP, 0], CLEAR, 14)
    disc(b, HERE, 0.026, TOP + 0.012, TOP + 0.045, WAX)
    lump(b, HERE, [0.006, 0.014], [0, TOP + 0.06, 0], FLAME)
  },
}

function thing(draw) {
  const builder = new MeshBuilder({ surfaces: true })
  draw(builder)
  return builder.geometry()
}

/** The lamps in a room are not in the light field, so this is the light that people in a room have too, see people/material.js. */
const furnitureMaterial = (field) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), field, {
  vertexPars: 'attribute vec2 surf;\nvarying vec2 vM;\nvarying float vCover;\nvarying float vUp;',
  vertex: 'vM = uv; vCover = surf.x; vUp = transformed.y;',
  pars: 'varying vec2 vM;\nvarying float vCover;\nvarying float vUp;',
  surface: `
    vec3 shines = max( vColor.rgb - 1.0, 0.0 );
    diffuseColor.rgb = min( diffuseColor.rgb, 1.0 );
    // The grain of the wood, as in rooms/material.js.
    if ( abs( vCover - ${COVER.wood}.0 ) < 0.5 ) diffuseColor.rgb *= 0.7 + 0.6 * fbm( vM * vec2( 85.0, 5.0 ) );`,
  emissive: `
    float up = 0.5 + 0.5 * inverseTransformDirection( normal, viewMatrix ).y;
    totalEmissiveRadiance += shines + diffuseColor.rgb * vec3( 1.0, 0.76, 0.5 ) * ( 0.12 + 0.75 * up * up ) * ( 0.35 + 0.65 * smoothstep( 0.1, 1.2, vUp ) );`,
})

/** The tables, the chairs and the things on the tables of all open rooms. Each kind is one draw call, however many rooms are open. */
export class Furniture {
  /** `models` is the result of rooms/models.js. */
  constructor(models, field) {
    const material = furnitureMaterial(field)
    const shapes = [...[...Object.keys(TOPS), ...CHAIRS].map((name) => [name, models.get(name)]), ...Object.entries(THINGS).map(([name, draw]) => [name, thing(draw)])]
    this.kinds = new Map(shapes.map(([name, geometry]) => [name, new THREE.InstancedMesh(geometry, material, CAPACITY)]))
    this.shadows = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadowMaterial(), CAPACITY * 2)
    this.shadows.renderOrder = 1
    for (const mesh of this.meshes) {
      if (mesh !== this.shadows) mesh.setColorAt(0, new THREE.Color())
      Object.assign(mesh, { count: 0, visible: false, castShadow: false })
    }
  }

  get meshes() {
    return [...this.kinds.values(), this.shadows]
  }

  /** `rooms` are the open ones: { layout, floor, stand(at, turn, y), tint }, with the result of layoutOf(). */
  place(rooms) {
    for (const mesh of this.meshes) mesh.count = 0
    const [matrix, colour] = [new THREE.Matrix4(), new THREE.Color()]
    const put = (mesh, x, y, z, turn, size = 1) => {
      if (mesh.count === mesh.instanceMatrix.count) return
      mesh.setMatrixAt(mesh.count++, matrix.makeRotationY(turn).scale(new THREE.Vector3(size, 1, size)).setPosition(x, y, z))
    }
    for (const { layout, floor, stand, tint } of rooms) {
      colour.set(TINTS[tint % TINTS.length])
      const lift = TOPS[layout.tables[0]?.kind] - TOP
      for (const [pieces, y, wide] of [[layout.tables, 0, WIDE], [layout.chairs, 0, NARROW], [layout.things, lift, 0]]) for (const { kind, at, turn } of pieces) {
        const { n, at: from } = stand(at, turn, floor + y)
        const [x, high, z] = from(0, 0, 0)
        const mesh = this.kinds.get(kind)
        put(mesh, x, high, z, Math.atan2(n[0], n[1]))
        if (wide) {
          mesh.setColorAt(mesh.count - 1, colour)
          put(this.shadows, x, floor + 0.015, z, 0, wide)
        }
      }
    }
    for (const mesh of this.meshes) {
      mesh.visible = mesh.count > 0
      mesh.instanceMatrix.needsUpdate = true
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
      if (mesh.count) mesh.computeBoundingSphere()
    }
  }
}
