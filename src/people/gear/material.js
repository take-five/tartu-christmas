import * as THREE from 'three'
import { lit } from '../../light/LightField.js'

/**
 * One material for skates and sleds. `dye` tells which corners take the colour of the instance. A corner whose `kind`
 * is not that of the instance is not drawn, so all kinds of a thing are one draw call.
 */
export function gearMaterial(field) {
  const material = lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }), field, {
    vertexPars: 'attribute float dye;\nattribute float kind;\nattribute vec4 look;',
    vertex: 'vColor.rgb *= mix( vec3( 1.0 ), look.rgb, dye );\nif ( abs( kind - look.w ) > 0.5 ) gl_Position = vec4( 0.0 );',
  })
  const key = material.customProgramCacheKey
  material.customProgramCacheKey = () => `gear|${key()}`
  return material
}
