import * as THREE from 'three'
import { lit } from '../../light/LightField.js'
import { BASE, MIDDLE } from './sizes.js'
import { WAYS } from './plan.js'

/** The marks lie on a square sheet around the snowman. Its size and the distance of its points in metres, and the texels along one side. */
export const SIDE = 11
const [STEP, TEXELS] = [0.37, 256]
/** The sheet is this far above the ground. */
const LIFT = 0.014

/** The sheet as a mesh on the ground. `ground([right, ahead])` is the height there. */
export function trackGeometry(ground) {
  const count = Math.round(SIDE / STEP)
  const geometry = new THREE.PlaneGeometry(SIDE, SIDE, count, count).rotateX(-Math.PI / 2)
  const { position, uv } = geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const [x, z] = [position.getX(i), position.getZ(i)]
    position.setY(i, ground([-x, z]) + LIFT)
    uv.setXY(i, x / SIDE + 0.5, z / SIDE + 0.5)
  }
  geometry.computeVertexNormals()
  geometry.computeBoundingSphere()
  return geometry
}

/** The ways of the two balls as a picture: for each ball how deep its mark is, and the share of the way where it lies. */
export function trackTexture() {
  const data = new Uint8Array(TEXELS * TEXELS * 4)
  for (const [k, [ball, { rolls, full }]] of [['base', BASE], ['middle', MIDDLE]].entries()) {
    const way = WAYS[ball]
    for (let s = 0; s <= way.length; s += 0.04) {
      const { at: [right, ahead] } = way.at(s)
      const half = (rolls + ((full - rolls) * s) / way.length) * 0.75
      const [u, v] = [(0.5 - right / SIDE) * TEXELS, (ahead / SIDE + 0.5) * TEXELS]
      const reach = (half / SIDE) * TEXELS
      for (let y = Math.floor(v - reach); y <= v + reach; y++) for (let x = Math.floor(u - reach); x <= u + reach; x++) {
        const deep = Math.round(255 * Math.min(1, 1.6 * (1 - Math.hypot(x + 0.5 - u, y + 0.5 - v) / reach)))
        const i = (y * TEXELS + x) * 4 + k * 2
        if (deep <= data[i]) continue
        data[i] = deep
        data[i + 1] = Math.round((s / way.length) * 255)
      }
    }
  }
  return Object.assign(new THREE.DataTexture(data, TEXELS, TEXELS), { magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, needsUpdate: true })
}

/**
 * The marks of the balls in thin snow, footprints around the snowman, and the shade below the balls. `rolled` is the share of the ways that is done,
 * `trodden` goes from 0 to 1, and `balls` are the place on the sheet, the radius and the height of each ball.
 */
export function trackMaterial(field, ways, { rolled, trodden, balls }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.92, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  return lit(material, field, {
    vertexPars: 'varying vec2 vSheet;',
    vertex: 'vSheet = uv;',
    pars: 'uniform sampler2D ways;\nuniform vec2 rolled;\nuniform float trodden;\nuniform vec4 balls[ 3 ];\nvarying vec2 vSheet;',
    uniforms: { ways: { value: ways }, rolled, trodden, balls },
    surface: /* glsl */ `
      vec4 way = texture2D( ways, vSheet );
      vec2 p = ( vSheet - 0.5 ) * ${SIDE}.0;
      vec2 done = step( vec2( way.g, way.a ), rolled );
      float mark = max( way.r * done.x, way.b * done.y );
      float fine = fbm( p * 7.0 ), coarse = fbm( p * 1.9 + 4.0 );
      // Most of the snow of the track is on the ball now, and dark grass lies open.
      float bare = smoothstep( 0.35, 0.75, mark + 0.8 * ( fine - 0.5 ) );
      // Feet have pressed the snow in cells of the length of a shoe.
      vec2 foot = vec2( p.x * 5.2, p.y * 5.8 ) + 1.6 * coarse;
      float shoe = smoothstep( 0.5, 0.75, vnoise( foot ) + 0.25 * ( fine - 0.5 ) );
      float around = 1.0 - smoothstep( 0.8, 3.1, length( p ) + 1.4 * ( coarse - 0.5 ) );
      float pressed = shoe * around * trodden;
      vec3 grass = mix( vec3( 0.13, 0.13, 0.075 ), vec3( 0.24, 0.22, 0.14 ), vnoise( p * vec2( 60.0, 41.0 ) ) );
      vec3 old = vec3( 0.52, 0.56, 0.63 ) * ( 0.8 + 0.35 * fine );
      float open = max( bare * ( 0.45 + 0.45 * smoothstep( 0.35, 0.6, fine ) ), pressed * 0.35 );
      diffuseColor.rgb = mix( old, grass, open );
      diffuseColor.a = max( smoothstep( 0.1, 0.45, mark ) * 0.85, pressed * 0.6 );
      float shade = 0.0;
      for ( int i = 0; i < 3; i ++ ) {
        float away = distance( p, balls[ i ].xy ) / balls[ i ].z;
        shade = max( shade, ( 1.0 - smoothstep( 0.35, 1.5, away ) ) * ( 1.0 - smoothstep( 0.0, 0.8, balls[ i ].w ) ) );
      }
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.02, 0.025, 0.035 ), shade / max( 0.001, shade + diffuseColor.a * ( 1.0 - shade ) ) );
      diffuseColor.a = shade * 0.8 + diffuseColor.a * ( 1.0 - shade * 0.8 );
      diffuseColor.a *= 1.0 - smoothstep( 70.0, 110.0, length( vViewPosition ) );
      if ( diffuseColor.a < 0.01 ) discard;
    `,
  })
}
