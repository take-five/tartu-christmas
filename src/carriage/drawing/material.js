import * as THREE from 'three'
import { lit } from '../../light/LightField.js'
import { LANTERNS } from '../model/coach.js'

/** The light of the two lanterns on the horse and the carriage. */
export const FLAME = [1, 0.62, 0.26]

/**
 * The one material of the horse, the harness and the carriage. The fourth number of a colour is the gloss: 0 gives light, and 1 is metal.
 * `lanterns` are the places of the flames in the world.
 */
export function carriageMaterial(field, map) {
  const lanterns = LANTERNS.map(() => new THREE.Vector3(0, -100, 0))
  const material = lit(new THREE.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.6 }), field, {
    pars: /* glsl */ `uniform vec3 lanterns[ ${LANTERNS.length} ];`,
    uniforms: { lanterns: { value: lanterns } },
    // The numbers of a colour are those of a picture. The first multiplication was done without the change to linear light.
    surface: /* glsl */ `
      diffuseColor.rgb *= pow( max( vColor.rgb, vec3( 0.001 ) ), vec3( 1.2 ) );
      float gloss = vColor.a;
      float isMetal = smoothstep( 0.97, 1.0, gloss );
      roughnessFactor = mix( 0.95 - gloss * 0.62, 0.34, isMetal );
      metalnessFactor = isMetal * 0.85;
    `,
    emissive: /* glsl */ `
      float glows = 1.0 - step( 0.004, gloss );
      totalEmissiveRadiance += glows * vec3( 1.15, 0.62, 0.2 );
      vec3 faces = inverseTransformDirection( normal, viewMatrix );
      for ( int i = 0; i < ${LANTERNS.length}; i ++ ) {
        vec3 to = lanterns[ i ] - vWPos;
        float d2 = dot( to, to );
        float turned = clamp( dot( faces, to ) / sqrt( d2 ) * 0.8 + 0.2, 0.0, 1.0 );
        totalEmissiveRadiance += ( 1.0 - glows ) * diffuseColor.rgb * vec3( ${FLAME.join(', ')} ) * turned * 0.42 / ( 0.09 + d2 );
      }
    `,
  })
  return { material, lanterns }
}
