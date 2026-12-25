import * as THREE from 'three'
import { lit } from '../../../light/LightField.js'
import { METRES, SIDE, hedgePicture } from './picture.js'

function picture(anisotropy) {
  const texture = new THREE.DataArrayTexture(hedgePicture(), SIDE, SIDE, 2)
  Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy, needsUpdate: true })
  texture.onUpdate = () => { texture.image.data = null }
  return texture
}

/**
 * The side of a clipped hedge. The picture is drawn three times at different depths, and the deeper ones move against the
 * front when the player walks. This needs no more triangles. `vSurf` is the layer of the picture, and the height: 0 at
 * the foot, 1 at the top edge, and more in the strip of twig tips above it. Only this strip has holes.
 */
export const createHedgeMaterial = (field, anisotropy) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, side: THREE.DoubleSide, alphaToCoverage: true }), field, {
  vertexPars: 'attribute vec2 surf;\nattribute float wet;\nvarying vec2 vM;\nvarying vec2 vSurf;',
  vertex: 'vM = uv; vSurf = surf + vec2( 0.0, wet );',
  uniforms: { hedge_t: { value: picture(anisotropy) } },
  pars: 'varying vec2 vM;\nvarying vec2 vSurf;\nuniform highp sampler2DArray hedge_t;',
  surface: /* glsl */ `
    float layer = floor( vSurf.x + 0.5 ), height = vSurf.y;
    vec3 out3 = inverseTransformDirection( normalize( vNormal ), viewMatrix );
    vec3 along = normalize( vec3( out3.z, 0.0, - out3.x ) );
    vec3 toEye = normalize( cameraPosition - vWPos );
    vec2 slide = vec2( dot( toEye, along ), toEye.y ) / max( abs( dot( toEye, out3 ) ), 0.35 );
    vec2 at = vM / ${METRES.toFixed(2)};
    vec4 front = texture( hedge_t, vec3( at, layer ) );
    float light = front.r, open = 0.0;
    if ( height > 1.0 ) {
      float tips = 0.25 + 0.75 * vnoise( vec2( vM.x * 11.0, 3.0 ) );
      diffuseColor.a = front.a * ( 1.0 - smoothstep( tips - 0.25, tips, height - 1.0 ) );
      if ( diffuseColor.a < 0.05 ) discard;
    } else {
      vec4 middle = texture( hedge_t, vec3( at - slide * 0.07 + vec2( 0.37, 0.61 ), layer ) );
      vec4 deep = texture( hedge_t, vec3( at - slide * 0.17 + vec2( 0.71, 0.23 ), layer ) );
      light = mix( mix( deep.r * deep.a * 0.22, middle.r * 0.5, middle.a ), front.r, front.a );
      open = 1.0 - front.a;
    }
    // The colour of twigs in the map looks too orange in the light of the lamps.
    if ( layer < 0.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), 0.45 );
    // Large soft patches hide that the picture repeats.
    float patches = vnoise( vM * vec2( 1.7, 2.3 ) + 5.0 );
    diffuseColor.rgb *= light * 3.4 * mix( 0.7, 1.25, patches ) * mix( 0.6, 1.0, smoothstep( 0.0, 0.35, height ) );
    // Snow stays in the forks, and in lumps below the top edge.
    float lumps = vnoise( vM * vec2( 9.0, 13.0 ) ) * 0.6 + vnoise( vM * vec2( 27.0, 31.0 ) ) * 0.4;
    float caught = smoothstep( 0.62, 0.72, lumps + 0.3 * smoothstep( 0.55, 1.0, height ) - 0.12 + 0.12 * patches ) * ( 1.0 - open ) * smoothstep( 0.1, 0.45, front.r );
    float snowy = clamp( front.g * ( 1.0 - open ) + caught * 0.85, 0.0, 1.0 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.58, 0.64, 0.74 ) * ( 0.75 + 0.25 * light ), snowy );
    occlusion = mix( 1.0, 0.55, open );
    vec3 turned = normalize( out3 + along * ( front.b - 0.5 ) * 1.3 + vec3( 0.0, 0.25 + 0.5 * snowy, 0.0 ) );
    normal = normalize( ( viewMatrix * vec4( turned, 0.0 ) ).xyz );
  `,
})
