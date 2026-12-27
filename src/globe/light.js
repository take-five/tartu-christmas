import * as THREE from 'three'

/** The giant window of the room is behind Toome hill, seen from the river. Its light gives the snow a pink side and the houses long shadows. */
export const WINDOW = new THREE.Vector3(-0.84, 0.36, 0.41).normalize()
export const HAZE = new THREE.Color(0.125, 0.15, 0.42)
const GLOW = new THREE.Color(0.66, 0.38, 0.62)

export const SUN = { colour: '#ffb6c0', strength: 1.25, direction: new THREE.Vector3(88, -72, -46) }

/** Strength of the light from the glass and the room for each kind of place. The streets of the city are darker. */
export const STRENGTH = { square: 1.15, street: 1.15, river: 1.15, park: 1.15, hill: 1.15 }

const vec = ({ x, y, z, r, g, b }) => `vec3( ${[x ?? r, y ?? g, z ?? b].map((v) => v.toFixed(4)).join(', ')} )`

/**
 * Fog with layers: thin in the air, thicker close to the ground, and pink towards the window. It replaces the fog of three.js for all
 * materials, because each of them would need the same change. Call it before the first picture.
 */
export function layFog() {
  Object.assign(THREE.ShaderChunk, {
    fog_pars_vertex: '#ifdef USE_FOG\n varying vec3 vFogWay;\n#endif',
    fog_vertex: '#ifdef USE_FOG\n vFogWay = ( vec4( mvPosition.xyz, 0.0 ) * viewMatrix ).xyz;\n#endif',
    fog_pars_fragment: '#ifdef USE_FOG\n uniform vec3 fogColor;\n uniform float fogDensity;\n varying vec3 vFogWay;\n#endif',
    fog_fragment: /* glsl */ `
      #ifdef USE_FOG
        float fogFar = length( vFogWay );
        // The mist is as thick as at a third of the way, which is close enough and needs no steps.
        float fogLow = exp( - max( 0.0, cameraPosition.y + vFogWay.y * 0.65 + 4.0 ) * 0.09 );
        float fogShare = 1.0 - exp( - pow( fogFar * fogDensity * ( 1.0 + 1.5 * fogLow ), 1.35 ) );
        float fogSun = pow( max( 0.0, dot( vFogWay / fogFar, ${vec(WINDOW)} ) ), 4.0 );
        gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( fogColor, ${vec(GLOW)}, fogSun * 0.75 ), fogShare );
      #endif`,
  })
}
