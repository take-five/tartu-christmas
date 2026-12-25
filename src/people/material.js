import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { ADULT_EYE, CANDLE, LANTERN } from './candles.js'
import { FADE, FAR } from './levels.js'

/** Positions are stored as shares of this length, in metres. */
export const REACH = 2.2

/** The files number the parts of a person in this order. */
export const PARTS = ['skin', 'hair', 'trousers', 'shoes', 'gloves', 'coat', 'hat', 'scarf', 'pack', 'bag', 'cup']
const is = (name) => `( abs( vPart - ${PARTS.indexOf(name)}.0 ) < 0.5 )`

// `pose` holds two rows of the bone texture and the share of the second row.
const VERTEX_PARS = /* glsl */ `
  attribute vec4 skinIndex;
  attribute vec4 skinWeight;
  attribute vec3 pose;
  attribute float part;
  attribute vec4 dressA;
  attribute vec4 dressB;
  uniform highp sampler2D boneRows;
  flat varying float vPart;
  flat varying float vStyle;
  flat varying vec3 vTint;
  flat varying vec3 vBand;
  flat varying vec3 vSkin;
  flat varying vec3 vLegs;
  varying vec3 vRest;
  varying float vHeight;
  varying vec3 vToFlame;
  uniform float bodySize;
  uniform float eyeHeight;
  mat3x4 poseAt( float row ) {
    vec2 size = vec2( textureSize( boneRows, 0 ) );
    mat3x4 m = mat3x4( 0.0 );
    for ( int i = 0; i < 4; i ++ ) {
      if ( skinWeight[ i ] == 0.0 ) continue;
      vec2 at = vec2( skinIndex[ i ] * 3.0 + 0.5, row + 0.5 );
      m += skinWeight[ i ] * mat3x4(
        textureLod( boneRows, at / size, 0.0 ),
        textureLod( boneRows, ( at + vec2( 1.0, 0.0 ) ) / size, 0.0 ),
        textureLod( boneRows, ( at + vec2( 2.0, 0.0 ) ) / size, 0.0 ) );
    }
    return m;
  }
  vec3 unpacked( float c ) {
    vec3 srgb = mod( floor( vec3( c / 65536.0, c / 256.0, c ) ), 256.0 ) / 255.0;
    return pow( srgb, vec3( 2.2 ) );
  }
  bool styled( float style, float bit ) { return mod( floor( style / bit ), 2.0 ) > 0.5; }
  vec4 lfWay( vec4 way ) {
    #ifdef USE_INSTANCING
      return instanceMatrix * way;
    #else
      return way;
    #endif
  }
  void wear() {
    vPart = part;
    vStyle = dressB.w;
    vBand = vec3( 1.0 );
    // The order is that of PARTS. Skin keeps its own colour, and hair painted on the head uses the band colour.
    if ( part < 0.5 ) { vTint = vec3( 1.0 ); vBand = unpacked( dressB.y ); }
    else if ( part < 1.5 ) vTint = unpacked( dressB.y );
    else if ( part < 2.5 ) vTint = unpacked( dressA.w );
    else if ( part < 4.5 ) vTint = unpacked( part > 3.5 && styled( dressB.w, 32768.0 ) ? dressB.z : dressB.x );
    else if ( part < 5.5 ) vTint = unpacked( dressA.x );
    else if ( part < 6.5 ) { vTint = unpacked( dressA.y ); vBand = unpacked( dressA.z ); }
    else if ( part < 7.5 ) { vTint = unpacked( dressA.z ); vBand = unpacked( dressA.y ); }
    else if ( part < 9.5 ) vTint = unpacked( dressB.z );
    else vTint = vec3( 0.8, 0.76, 0.7 );
    if ( styled( dressB.w, 65536.0 ) && ( abs( part - 2.0 ) < 0.5 || abs( part - 5.0 ) < 0.5 ) ) vBand = unpacked( dressA.z );
    vSkin = unpacked( dressB.z );
    vLegs = unpacked( dressA.w );
  }
  bool absent() {
    if ( part > 5.5 && part < 7.5 ) return styled( dressB.w, part < 6.5 ? 256.0 : 512.0 );
    if ( part > 0.5 && part < 1.5 ) return styled( dressB.w, 2048.0 );
    return part > 7.5 && ! styled( dressB.w, part < 8.5 ? 8.0 : part < 9.5 ? 16.0 : 32.0 );
  }
`

// The coat below a wrap is thinner, or the shoulders would come through the wrap in some steps.
const UNDER_WRAP = 'if ( abs( part - 5.0 ) < 0.5 && styled( dressB.w, 4096.0 ) ) transformed -= normal * 0.04 * smoothstep( 1.0, 1.1, transformed.y );'

/** A short sleeve ends this far from the middle of the body, as a share of the height of the eyes. */
const SLEEVE = 0.2
// A pullover is thinner than a coat, and an arm without a sleeve is thinner still.
const INDOORS = `if ( styled( dressB.w, 32768.0 ) && abs( part - 5.0 ) < 0.5 ) transformed -= normal * ( styled( dressB.w, 65536.0 ) && abs( transformed.x ) > ${SLEEVE} * eyeHeight ? 0.022 : 0.012 );`

const FRAGMENT_PARS = /* glsl */ `
  uniform sampler2D clothes;
  uniform sampler2D clothesNormals;
  uniform float eyeHeight;
  varying vec3 vToFlame;
  flat varying float vPart;
  flat varying float vStyle;
  flat varying vec3 vTint;
  flat varying vec3 vBand;
  flat varying vec3 vSkin;
  flat varying vec3 vLegs;
  varying vec3 vRest;
  varying float vHeight;
  // The knit of the scarf repeats inside its cell of the sheet of clothes. Its border of 4 pixels repeats too.
  const vec2 KNIT_AT = vec2( 1028.0 / 2048.0, 1540.0 / 3072.0 );
  const vec2 KNIT_SIZE = vec2( 504.0 / 2048.0, 504.0 / 3072.0 );
  bool styled( float bit ) { return mod( floor( vStyle / bit ), 2.0 ) > 0.5; }
`

const COLOUR = /* glsl */ `
  vec2 at = vMapUv;
  vec2 atX = dFdx( at );
  vec2 atY = dFdy( at );
  bool onHead = vPart < 1.5;
  float vest = 0.0;
  // The cloth of a shirt and an apron is too fine to see.
  bool isFlat = false;
  if ( onHead ) {
    vec4 texel = textureGrad( map, at, atX, atY );
    if ( ${is('skin')} ) {
      // On the head, a lower alpha marks painted hair.
      diffuseColor.rgb = texel.rgb * mix( vec3( 1.0 ), vBand, clamp( 2.0 - 2.0 * texel.a, 0.0, 1.0 ) );
      diffuseColor.a = 1.0;
    } else diffuseColor = vec4( texel.rgb * vTint, texel.a );
  } else {
    vec3 tint = vTint;
    if ( ${is('scarf')} ) {
      vec2 knit = at * 8.0;
      if ( styled( 4.0 ) && fract( knit.x * 1.5 ) > 0.62 ) tint = vBand;
      at = KNIT_AT + fract( knit ) * KNIT_SIZE;
      atX *= 8.0 * KNIT_SIZE;
      atY *= 8.0 * KNIT_SIZE;
    } else if ( ${is('hat')} && styled( 2.0 ) ) {
      float up = vRest.y - eyeHeight;
      if ( abs( up - 0.082 ) < 0.011 || abs( up - 0.108 ) < 0.005 ) tint = vBand;
    } else if ( ${is('coat')} && styled( 1.0 ) ) {
      vec2 line = abs( fract( vRest.xy * 11.0 ) - 0.5 );
      vec2 wide = smoothstep( vec2( 0.24 ), vec2( 0.2 ), line );
      tint *= mix( 1.25, 0.6, ( wide.x + wide.y ) * 0.5 );
    }
    if ( styled( 32768.0 ) ) {
      vec3 on = vRest / eyeHeight;
      bool isCoat = ${is('coat')};
      if ( isCoat ) {
        // The folds and pockets of the coat do not belong to a pullover, so it has the knit of the scarf at one size.
        vec2 knit = vRest.xy * 5.0;
        at = KNIT_AT + fract( knit ) * KNIT_SIZE;
        atX = dFdx( knit ) * KNIT_SIZE;
        atY = dFdy( knit ) * KNIT_SIZE;
      }
      if ( styled( 65536.0 ) && ! ${is('gloves')} ) {
        isFlat = isCoat;
        if ( isCoat && abs( on.x ) > ${SLEEVE} ) tint = vSkin;
        else {
          // The coat below the belt is a pair of wide trousers. The apron goes around the hips, and its bib is in front.
          bool isLow = on.y < 0.615;
          if ( isCoat && isLow ) tint = vLegs;
          bool isBelt = abs( on.y - 0.615 ) < 0.008;
          bool isStrap = on.y > 0.78 && on.y < 0.9 && abs( abs( on.x ) - 0.072 ) < 0.012;
          bool isPiece = on.z > ( isLow ? -0.01 : 0.0 ) && on.y > 0.36 && on.y < 0.78 && abs( on.x ) < ( isLow ? 0.15 : 0.085 );
          if ( isBelt || isStrap || isPiece ) {
            tint = isBelt ? vBand * 0.75 : vBand;
            isFlat = true;
          }
        }
      }
    }
    if ( ${is('coat')} && styled( 1024.0 ) ) {
      // A vest covers the coat without its sleeves. The two bands reflect the lamps.
      float up = vRest.y / eyeHeight;
      if ( abs( vRest.x ) < eyeHeight * 0.115 && up > 0.54 ) {
        bool band = abs( up - 0.62 ) < 0.018 || abs( up - 0.72 ) < 0.018 || ( up > 0.72 && abs( abs( vRest.x ) - eyeHeight * 0.06 ) < eyeHeight * 0.014 );
        tint = band ? vec3( 0.75, 0.78, 0.8 ) : vec3( 0.62, 0.85, 0.05 );
        vest = band ? 0.1 : 0.05;
      }
    }
    float grey = isFlat ? 0.8 : textureGrad( clothes, at, atX, atY ).r;
    diffuseColor = vec4( tint * pow( grey, 2.2 ), 1.0 );
  }
`

const BUMP = /* glsl */ `
  vec2 bump = ( onHead ? textureGrad( normalMap, at, atX, atY ) : textureGrad( clothesNormals, at, atX, atY ) ).xy * 2.0 - 1.0;
  if ( isFlat ) bump = vec2( 0.0 );
  normal = normalize( tbn * vec3( bump, sqrt( clamp( 1.0 - dot( bump, bump ), 0.0, 1.0 ) ) ) );
  // A strand of hair has the normal of the head on both sides.
  if ( ${is('hair')} ) normal = normalize( vNormal );
`

const SURFACE = /* glsl */ `
  // The share of the samples of a pixel, because the material uses alpha to coverage.
  diffuseColor.a *= 1.0 - smoothstep( ${FADE}.0, ${FAR - 4}.0, distance( vWPos, cameraPosition ) );
  occlusion = mix( 0.55, 1.0, smoothstep( 0.0, 0.9, vHeight ) );
  if ( vPart > 4.5 && vPart < 9.5 ) {
    float up = inverseTransformDirection( normal, viewMatrix ).y;
    float dusted = smoothstep( 0.62, 0.95, up ) * smoothstep( 1.0, 1.3, vHeight ) * smoothstep( 0.4, 0.8, vnoise( vRest.xz * 420.0 ) * 0.6 + vnoise( vRest.xz * 60.0 ) * 0.4 );
    // Snow melts on people in a bus or in a room.
    if ( ! styled( 64.0 ) && ! styled( 128.0 ) && ! styled( 131072.0 ) ) diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.84, 0.92 ), dusted * 0.5 );
  }
`

// The lamps in a bus or a room are not in the light field.
const EMISSIVE = /* glsl */ `
  totalEmissiveRadiance += diffuseColor.rgb * vest;
  if ( styled( 64.0 ) || styled( 128.0 ) ) {
    float above = 0.6 + 0.4 * inverseTransformDirection( normal, viewMatrix ).y;
    totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.95, 0.86 ) * above * ( styled( 64.0 ) ? 0.5 : 0.16 );
  }
  // The lamps of a room hang low and are warm, and little of their light comes to the feet.
  if ( styled( 131072.0 ) ) {
    float up = 0.5 + 0.5 * inverseTransformDirection( normal, viewMatrix ).y;
    totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.76, 0.5 ) * ( 0.12 + 0.75 * up * up ) * ( 0.35 + 0.65 * smoothstep( 0.1, 1.2, vHeight ) );
  }
`

const vec3 = (v) => `vec3( ${v.map((n) => n.toFixed(3)).join(', ')} )`
/** The way from each point to the flame of a carried light, in the space of the camera. The clips hold the light at a fixed place. */
const TO_FLAME = /* glsl */ `
  vToFlame = vec3( 0.0 );
  if ( styled( dressB.w, 8192.0 ) || styled( dressB.w, 16384.0 ) ) {
    vec3 flame = ( styled( dressB.w, 8192.0 ) ? ${vec3(CANDLE.flame)} : ${vec3(LANTERN.flame)} ) * bodySize;
    vToFlame = ( modelViewMatrix * lfWay( vec4( flame - transformed, 0.0 ) ) ).xyz;
  }
`
/** One candle is weak. It lights only the person who carries it. */
const CANDLE_LIGHT = /* glsl */ `
  if ( styled( 8192.0 ) || styled( 16384.0 ) ) {
    float away = dot( vToFlame, vToFlame );
    float facing = clamp( dot( normal, vToFlame / sqrt( away + 0.0001 ) ) * 0.8 + 0.2, 0.0, 1.0 );
    totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.52, 0.17 ) * facing * 0.085 / ( away + 0.035 );
  }
`

/**
 * One material draws a whole person: head, clothes and bags. It takes the pose from the
 * bone texture, the head from its own textures, and all cloth from the shared grey sheet.
 */
export function personMaterial({ map, normalMap }, { bones, sheet, eye = 1.6 }, field) {
  const material = new THREE.MeshStandardMaterial({ map, normalMap, roughness: 0.9, side: THREE.DoubleSide, alphaTest: 0.35, alphaToCoverage: true })
  lit(material, field, {
    vertexPars: VERTEX_PARS,
    vertex: 'vRest = position * REACH; vHeight = transformed.y;'.replace('REACH', REACH.toFixed(3)) + TO_FLAME,
    pars: FRAGMENT_PARS,
    surface: SURFACE,
    emissive: EMISSIVE + CANDLE_LIGHT,
    uniforms: { boneRows: { value: bones }, clothes: { value: sheet?.colour }, clothesNormals: { value: sheet?.normal }, eyeHeight: { value: eye }, bodySize: { value: eye / ADULT_EYE } },
  })
  material.userData.shared = { clothes: sheet?.colour, clothesNormals: sheet?.normal }
  const withLight = material.onBeforeCompile
  material.onBeforeCompile = (shader) => {
    withLight(shader)
    shader.vertexShader = shader.vertexShader
      .replace('#include <begin_vertex>', `vec3 transformed = position * ${REACH.toFixed(3)};\nwear();\n${UNDER_WRAP}\n${INDOORS}`)
      .replace('#include <skinbase_vertex>', `
        mat3x4 posedBy = poseAt( pose.y );
        if ( pose.z < 1.0 ) posedBy = poseAt( pose.x ) * ( 1.0 - pose.z ) + posedBy * pose.z;`)
      .replace('#include <skinnormal_vertex>', 'objectNormal = normalize( vec4( objectNormal, 0.0 ) * posedBy );')
      // All corners of an absent bag fall on one point, and nothing is drawn.
      .replace('#include <skinning_vertex>', 'transformed = absent() ? vec3( 0.0 ) : vec4( transformed, 1.0 ) * posedBy;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', COLOUR)
      .replace('#include <normal_fragment_maps>', BUMP)
  }
  const key = material.customProgramCacheKey
  material.customProgramCacheKey = () => `person|${key()}`
  return material
}

export const contactMaterial = () => new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -2,
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4( position, 1.0 ); }',
  fragmentShader: 'varying vec2 vUv; void main() { float d = length( vUv - 0.5 ) * 2.0; gl_FragColor = vec4( 0.004, 0.006, 0.012, 0.75 * pow( clamp( 1.0 - d, 0.0, 1.0 ), 1.2 ) ); }',
})
