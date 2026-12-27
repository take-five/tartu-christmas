import * as THREE from 'three'
import { rng } from '../random.js'
import { ALWAYS } from './Snow.js'
import { LANTERN_HEIGHT } from './lamps.js'
import { LANTERNS, TOWN_HALL, TREE } from './layout.js'

/** Round points of light: the flakes and the halos of the lamps. `viewHeight` is in drawn pixels. */
function points(geometry, { size, colour, blending, nearest }) {
  const material = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, viewHeight: { value: 1000 } },
    transparent: true,
    depthWrite: false,
    blending,
    vertexShader: /* glsl */ `
      attribute vec4 look;
      uniform float time, viewHeight;
      varying vec4 vColor;
      void main() {
        vec4 mv = viewMatrix * vec4( position, 1.0 );
        gl_Position = projectionMatrix * mv;
        float size = ${size};
        gl_PointSize = clamp( size * projectionMatrix[1][1] * viewHeight * 0.5 / max( 0.1, - mv.z ), 1.5, 400.0 );
        vColor = ${colour};
        // A point close to the eye would cover the picture.
        vColor.a *= smoothstep( ${nearest[0]}, ${nearest[1]}, - mv.z );
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vColor;
      void main() {
        float d = length( gl_PointCoord - 0.5 ) * 2.0;
        float k = ${blending === THREE.AdditiveBlending ? 'pow( max( 0.0, 1.0 - d ), 2.6 )' : 'smoothstep( 1.0, vColor.a < 0.2 ? 0.0 : 0.45, d )'};
        gl_FragColor = vec4( vColor.rgb, vColor.a * k );
        #include <colorspace_fragment>
      }`,
  })
  const object = new THREE.Points(geometry, material)
  object.frustumCulled = false
  object.renderOrder = 5
  return object
}

/** The flakes of a Snow. They turn in the air and shine for a moment. */
export function createFlakes(snow) {
  const random = rng(9)
  const look = Array.from({ length: snow.count * 4 }, random)
  // Some of those that fly only after a shake are clouds of fine snow. Their first number is 2.
  for (let i = ALWAYS; i < snow.count; i += 14) look[i * 4] = 2
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(snow.position, 3).setUsage(THREE.DynamicDrawUsage))
  geometry.setAttribute('look', new THREE.Float32BufferAttribute(look, 4))
  const flakes = points(geometry, {
    size: 'look.x > 1.5 ? 4.0 + look.y * 4.0 : mix( 0.07, 0.3, look.x * look.x )',
    colour: 'vec4( mix( vec3( 0.72, 0.82, 1.0 ), vec3( 1.0, 0.86, 0.66 ), step( 0.8, look.y ) ) * ( 0.72 + 0.6 * pow( 0.5 + 0.5 * sin( time * ( 1.5 + look.z * 4.0 ) + look.w * 40.0 ), 8.0 ) ), look.x > 1.5 ? 0.19 : 0.92 )',
    blending: THREE.NormalBlending,
    nearest: ['0.5', 'look.x > 1.5 ? 9.0 : 2.0'],
  })
  flakes.update = () => {
    geometry.setDrawRange(0, snow.drawn)
    geometry.attributes.position.needsUpdate = true
  }
  return flakes
}

/** Soft light around the lamps. It takes the place of a glow pass over the whole picture. */
export function createHalos() {
  const [position, look] = [[], []]
  const add = (x, y, z, size, strength) => {
    position.push(x, y, z)
    look.push(size, strength, 0, 0)
  }
  for (const [x, z] of LANTERNS) add(x, LANTERN_HEIGHT - 0.1, z, 3.6, 0.4)
  add(TREE.x, TREE.height + 0.6, TREE.z, 7, 0.42)
  add(TOWN_HALL.x + 0.2, 20, TOWN_HALL.z + 3.4, 8, 0.24)
  add(TOWN_HALL.x + 0.3, 24.2, TOWN_HALL.z + 2.5, 7, 0.3)
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('look', new THREE.Float32BufferAttribute(look, 4))
  return points(geometry, { size: 'look.x', colour: 'vec4( 1.0, 0.56, 0.2, look.y )', blending: THREE.AdditiveBlending, nearest: ['0.5', '4.0'] })
}
