import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { rng } from '../random.js'
import { TO_WALL } from './places.js'

/** The person has cleared this part of the pavement so far: from behind them up to the shovel, and to both sides, in metres. */
const [BEHIND, AHEAD, HALF] = [-4.6, 1.5, 0.62]
/** The heap of thrown snow along the wall. */
const HEAP = { from: -4.3, to: 1.8, middle: 0.86, half: 0.33, height: 0.25 }
const LIFT = 0.014
const [STEP, ACROSS] = [0.14, 9]

/**
 * The cleared pavement and the heap in one mesh. `at` is the place of the person and `ground(x, z)` the height of the street.
 * `side` is 0 on the pavement, where it goes to 1 at the edge, and 2 on the heap.
 */
export function pathGeometry({ at: [x, z], heading }, ground) {
  const [sin, cos] = [Math.sin(heading), Math.cos(heading)]
  const random = rng(311)
  const [position, side, index] = [[], [], []]
  const sheet = (from, to, across, point) => {
    const [rows, base] = [Math.round((to - from) / STEP), side.length]
    for (let i = 0; i <= rows; i++) for (let k = 0; k <= across; k++) {
      const { left, up, kind } = point(i / rows, k / across)
      const ahead = from + ((to - from) * i) / rows
      const [px, pz] = [x + sin * ahead + cos * left, z + cos * ahead - sin * left]
      position.push(px, ground(px, pz) + up, pz)
      side.push(kind)
    }
    for (let i = 0; i < rows; i++) for (let k = 0; k < across; k++) {
      const a = base + i * (across + 1) + k
      index.push(a, a + across + 1, a + 1, a + 1, a + across + 1, a + across + 2)
    }
  }
  sheet(BEHIND, AHEAD, ACROSS, (t, u) => ({ left: (u * 2 - 1) * HALF, up: LIFT, kind: Math.min(1, Math.max(Math.abs(u * 2 - 1), 1 - Math.min(t, 1 - t) * 9)) }))
  const lumps = Array.from({ length: 80 }, () => random())
  const lump = (v) => lumps[Math.floor(v) % 80] + (lumps[(Math.floor(v) + 1) % 80] - lumps[Math.floor(v) % 80]) * (v % 1)
  sheet(HEAP.from, HEAP.to, ACROSS, (t, u) => {
    const ends = Math.min(1, Math.min(t, 1 - t) * 6) ** 0.6
    const profile = Math.sin(Math.PI * u) ** 0.9 * (0.6 + 0.4 * lump(t * 17 + u * 2)) * (0.85 + 0.3 * lump(t * 41 + u * 9 + 11))
    const wide = HEAP.half * (0.75 + 0.35 * lump(t * 13 + 40))
    return { left: Math.min(TO_WALL - 0.03, HEAP.middle + (u * 2 - 1) * wide), up: HEAP.height * ends * profile - 0.02, kind: 2 }
  })
  const geometry = new THREE.BufferGeometry().setIndex(index)
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('side', new THREE.Float32BufferAttribute(side, 1))
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

export function pathMaterial(field, materials) {
  return lit(new THREE.MeshStandardMaterial({ roughness: 0.7, side: THREE.DoubleSide, alphaToCoverage: true }), field, {
    vertexPars: 'attribute float side;\nvarying float vSide;',
    vertex: 'vSide = side;',
    pars: `${materials.samplers('snow_n')}\nvarying float vSide;`,
    uniforms: { snow_n: materials.tex.snow_n },
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      float fine = fbm( p * 9.0 );
      vec3 snowC = mix( vec3( 0.68, 0.74, 0.84 ), vec3( 0.86, 0.89, 0.95 ), fine );
      if ( vSide > 1.5 ) {
        // Snow from a pavement is lumpy and a little grey.
        diffuseColor.rgb = snowC * ( 0.8 + 0.2 * vnoise( p * 14.0 ) );
        roughnessFactor = 0.88;
        normal = bump( normal, reliefOf( texture2D( snow_n, p * 0.9 ).xy ), p, 1.0 );
      } else {
        // Wet stone with stripes of thin snow that the shovel has left.
        float left = smoothstep( 0.5, 0.75, fbm( p * vec2( 3.1, 2.7 ) ) + 0.25 * ( fine - 0.5 ) );
        diffuseColor.rgb = mix( vec3( 0.17, 0.165, 0.16 ) * ( 0.75 + 0.5 * vnoise( p * 60.0 ) ), snowC * 0.8, left * 0.75 );
        roughnessFactor = mix( 0.5, 0.86, left );
        diffuseColor.a = smoothstep( 0.0, 0.16, 0.92 - vSide + 0.5 * ( fbm( p * 4.0 ) - 0.55 ) );
      }
    `,
  })
}
