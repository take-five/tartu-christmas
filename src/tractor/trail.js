import * as THREE from 'three'
import { FIELD_PARS, lit } from '../light/LightField.js'
import { BRUSH } from './model.js'
import { LENGTH, pointAt } from './route.js'

/** The wet strip behind the brush dries after this many metres. */
export const DRY = 45
const [STEP, ACROSS, HALF] = [0.5, 4, BRUSH.long / 2 + 0.12]
const PER_ROW = ACROSS * 6

/** The strip along the whole way. It begins before the start of the way, so that the part behind the tractor is always one piece. */
export function trailGeometry() {
  const rows = Math.ceil((LENGTH + DRY) / STEP) + 1
  const [position, along, index] = [[], [], []]
  for (let i = 0; i < rows; i++) {
    const s = i * STEP - DRY
    const [a, b, here] = [pointAt(s - 0.2), pointAt(s + 0.2), pointAt(s)]
    const size = Math.hypot(b.x - a.x, b.z - a.z)
    for (let k = 0; k <= ACROSS; k++) {
      const side = (k / ACROSS) * 2 - 1
      position.push(here.x - ((b.z - a.z) / size) * side * HALF, 0, here.z + ((b.x - a.x) / size) * side * HALF)
      along.push(s, side)
      if (i && k) index.push(...[[0, 0], [-1, 0], [0, -1], [0, -1], [-1, 0], [-1, -1]].map(([row, column]) => (i + row) * (ACROSS + 1) + k + column))
    }
  }
  const geometry = new THREE.BufferGeometry().setIndex(index)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  geometry.setAttribute('along', new THREE.Float32BufferAttribute(along, 2))
  return geometry
}

/** Shows only the part behind the brush, which is at `s`. */
export const showTrail = (geometry, s) => geometry.setDrawRange(Math.max(0, Math.floor(s / STEP)) * PER_ROW, Math.ceil(DRY / STEP) * PER_ROW)

/** `brush` is { value: [place of the brush, length of the strip] }. */
export function trailMaterial(field, brush) {
  const material = lit(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 }), field, {
    vertexPars: `precision highp sampler3D;\n${FIELD_PARS}\nattribute vec2 along;\nvarying vec2 vAlong;`,
    vertex: 'vAlong = along;',
    pars: 'uniform vec2 brush;\nvarying vec2 vAlong;',
    uniforms: { brush },
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      float old = ( brush.x - vAlong.x ) / brush.y;
      float edge = abs( vAlong.y ) + 0.3 * ( fbm( p * 5.0 ) - 0.5 );
      float wet = smoothstep( 0.95, 0.75, edge ) * ( 0.75 + 0.5 * ( fbm( p * 1.7 ) - 0.5 ) );
      // The brush leaves small lumps of snow at the right side, and lines of its bristles.
      float crumbs = smoothstep( 0.6, 0.78, vnoise( p * 17.0 ) * 0.6 + fbm( p * 5.0 ) * 0.55 ) * smoothstep( 0.55, 0.85, vAlong.y ) * smoothstep( 1.0, 0.92, vAlong.y );
      wet *= 0.85 + 0.15 * vnoise( vec2( vAlong.y * 60.0, vAlong.x * 0.7 ) );
      diffuseColor = vec4( mix( vec3( 0.012, 0.012, 0.014 ), vec3( 0.75, 0.79, 0.87 ), crumbs ), max( wet * 0.42, crumbs ) );
      diffuseColor.a *= smoothstep( 0.0, 0.004, old ) * smoothstep( 1.0, 0.35, old );
      roughnessFactor = mix( 0.28, 0.9, crumbs );`,
  })
  const before = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer)
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y = lfGround( position.xz ) + 0.025;')
  }
  return material
}
