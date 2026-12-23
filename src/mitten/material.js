import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { AROUND, ROWS, THUMB, YARNS, yarnAt } from './pattern.js'

function patternTexture() {
  const rows = ROWS + THUMB
  const data = new Uint8Array(AROUND * rows * 4)
  for (let y = 0; y < rows; y++) for (let x = 0; x < AROUND; x++) {
    const hex = parseInt(YARNS[yarnAt(x, y)].slice(1), 16)
    data.set([hex >> 16, (hex >> 8) & 255, hex & 255, 255], (y * AROUND + x) * 4)
  }
  return Object.assign(new THREE.DataTexture(data, AROUND, rows), { colorSpace: THREE.SRGBColorSpace, wrapS: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 4, needsUpdate: true })
}

/** Knitted wool. Near the eye each stitch is a V of two strands. `snow` is the share of snow on the upper side. */
export function mittenMaterial(field) {
  const uniforms = { pattern: { value: patternTexture() }, snow: { value: 1 } }
  const material = lit(new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }), field, {
    vertexPars: 'attribute vec2 stitch;\nvarying vec2 vStitch;',
    vertex: 'vStitch = stitch;',
    pars: 'uniform sampler2D pattern;\nuniform float snow;\nvarying vec2 vStitch;',
    surface: /* glsl */ `
      float px = max( fwidth( vStitch.x ), fwidth( vStitch.y ) );
      float leg = abs( fract( vStitch.x ) - 0.5 );
      vec2 cell = vec2( floor( vStitch.x ), floor( vStitch.y - leg * 1.1 + 0.55 ) );
      vec3 far = texture2D( pattern, vStitch / vec2( ${AROUND}.0, ${ROWS + THUMB}.0 ) ).rgb;
      vec3 yarn = texelFetch( pattern, ivec2( mod( cell.x, ${AROUND}.0 ), clamp( cell.y, 0.0, ${ROWS + THUMB - 1}.0 ) ), 0 ).rgb;
      float up = fract( vStitch.y - leg * 1.1 + 0.55 );
      // Each strand is round, and dark gaps lie between the strands.
      float strand = 1.0 - pow( abs( leg - 0.25 ) * 4.0, 2.0 );
      float gap = smoothstep( 0.0, 0.45, strand ) * smoothstep( 0.0, 0.22, up ) * smoothstep( 1.0, 0.82, up );
      float fibre = vnoise( vec2( vStitch.x * 9.0 + up * 3.0, vStitch.y * 14.0 ) );
      float detail = 1.0 - smoothstep( 0.35, 0.9, px );
      diffuseColor.rgb = mix( far * 0.82, yarn * ( 0.35 + 0.65 * gap ) * ( 0.82 + 0.32 * fibre ), detail );
      vec3 outside = inverseTransformDirection( normal, viewMatrix );
      float grains = vnoise( vStitch * 2.3 ) * 0.5 + vnoise( vStitch * 0.23 + 3.0 ) * 0.5;
      float cover = snow * smoothstep( 0.5, 0.9, outside.y ) * smoothstep( 0.62, 0.74, grains );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.82, 0.9 ), cover );
    `,
    uniforms,
  })
  return Object.assign(material, { uniforms })
}
