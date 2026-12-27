import * as THREE from 'three'
import { lit } from '../../light/LightField.js'
import { BONES } from '../../people/gaze.js'
import { FADE, FAR } from '../../people/levels.js'
import { REACH } from '../../people/material.js'
import { CHART, chartTexture } from './charts.js'
import { POINT, STITCHES, YARNS, yarnTexture } from './yarns.js'

/** The parts with a colour of `look`, see people/look.js. 0 is a colour of its own. */
export const DYES = ['own', 'coat', 'hat', 'scarf', 'trousers', 'shoes', 'hair', 'bag']
/** The parts that some people do not have, with the bit of people/look.js. A negative bit hides the part. */
const PARTS = { all: 0, hat: -256, scarf: -512, pack: 8, bag: 16, cup: 32, apron: 32768, light: 8192 }
export const HIDES = Object.keys(PARTS)

const bitOf = (name) => `${Math.abs(PARTS[name])}.0`
const ABSENT = HIDES.slice(1).map((name, i) => `if ( hides == ${i + 1}.0 ) return ${PARTS[name] < 0 ? '' : '! '}has( ${bitOf(name)} );`).join('\n    ')

/** The numbers of a corner. `ink` is the first colour with its dye and its yarn, and `dye` the second one with its chart and the part. */
const COMMON_VERTEX = /* glsl */ `
  attribute vec4 ink;
  attribute vec4 dye;
  attribute float fibre;
  flat varying vec3 vInk;
  flat varying vec3 vDye;
  flat varying vec2 vKind;
  varying vec2 vThread;
  varying float vHeight;
  vec3 light( vec3 srgb ) { return pow( srgb, vec3( 2.2 ) ); }
  void sew() {
    vThread = uv;
    vKind = vec2( floor( ink.w / 8.0 ), mod( dye.w, 32.0 ) );
    vInk = light( ink.rgb / 255.0 );
    vDye = light( dye.rgb / 255.0 );
  }
`

/** Poses a figure of the crowd in the way of people/material.js. */
export const POSE_VERTEX = /* glsl */ `
  attribute vec4 skinIndex;
  attribute vec4 skinWeight;
  attribute vec3 pose;
  attribute vec4 dressA;
  attribute vec4 dressB;
  attribute vec4 live;
  uniform highp sampler2D boneRows;
  uniform vec3 neckPivot;
  flat varying float vStyle;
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
  bool has( float bit ) { return mod( floor( dressB.w / bit ), 2.0 ) > 0.5; }
  float shareOf( float first, float last ) {
    vec4 isIn = step( vec4( first - 0.5 ), skinIndex ) * step( skinIndex, vec4( last + 0.5 ) );
    return dot( isIn, skinWeight );
  }
  mat3 headTurn( float share ) {
    if ( share == 0.0 ) return mat3( 1.0 );
    vec3 s = sin( live.xyz * share ), c = cos( live.xyz * share );
    return mat3( c.y, 0.0, - s.y,  0.0, 1.0, 0.0,  s.y, 0.0, c.y )
      * mat3( 1.0, 0.0, 0.0,  0.0, c.x, s.x,  0.0, - s.x, c.x )
      * mat3( c.z, s.z, 0.0,  - s.z, c.z, 0.0,  0.0, 0.0, 1.0 );
  }
  vec3 stooped( vec3 at ) {
    float up = max( 0.0, at.y - neckPivot.y * 0.6 );
    return at + vec3( 0.0, 0.0, ( live.w - floor( live.w + 0.5 ) ) * up * shareOf( ${BONES.spine}.0, 99.0 ) );
  }
`

const DRESS_VERTEX = /* glsl */ `
  bool absent() {
    float hides = floor( dye.w / 32.0 );
    if ( hides == 0.0 ) return false;
    ${ABSENT}
    return false;
  }
  /** The colours of the city are for real coats. Dyed wool is stronger and not as dark. */
  vec3 dyed( float c ) {
    vec3 srgb = mod( floor( vec3( c / 65536.0, c / 256.0, c ) ), 256.0 ) / 255.0;
    float grey = dot( srgb, vec3( 0.3, 0.59, 0.11 ) );
    return light( clamp( mix( vec3( grey ), srgb, 1.5 ) * 0.8 + 0.16, 0.0, 0.95 ) );
  }
  void colour() {
    float slot = mod( ink.w, 8.0 );
    vStyle = dressB.w;
    if ( slot < 0.5 ) return;
    float c = slot < 1.5 ? dressA.x : slot < 2.5 ? dressA.y : slot < 3.5 ? dressA.z : slot < 4.5 ? dressA.w : slot < 5.5 ? dressB.x : slot < 6.5 ? dressB.y : dressB.z;
    // The own colour is a shade here, and the middle of its range changes nothing.
    vInk = dyed( c ) * ink.rgb / 128.0;
  }
`

const FRAGMENT = /* glsl */ `
  uniform mediump sampler2DArray yarns;
  uniform mediump sampler2DArray charts;
  flat varying vec3 vInk;
  flat varying vec3 vDye;
  flat varying vec2 vKind;
  varying vec2 vThread;
  varying float vHeight;
  const vec3 CREAM = vec3( 0.86, 0.78, 0.64 );
  float hollow = 0.0;
  float rim = 0.0;
`

const COLOUR = /* glsl */ `
  vec4 thread = texture( yarns, vec3( vThread / ${STITCHES}.0, vKind.x ) );
  bool isGloss = vKind.x > ${YARNS.gloss}.0 - 0.5;
  bool isKnit = abs( vKind.x - 1.5 ) < 0.6;
  vec3 wool = vInk;
  if ( vKind.y > 0.5 ) {
    vec2 at = vThread;
    vec2 atX = dFdx( at ) / ${CHART}.0;
    vec2 atY = dFdy( at ) / ${CHART}.0;
    if ( isKnit ) {
      // Each stitch has one colour, so the border between two colours follows the legs of the stitches.
      at.y -= abs( fract( at.x ) - 0.5 ) * ${(2 * POINT).toFixed(3)};
      at = floor( at ) + 0.5;
    }
    vec4 share = textureGrad( charts, vec3( at / ${CHART}.0, vKind.y ), atX, atY );
    wool = mix( mix( wool, vDye, share.r ), CREAM, share.g );
  }
  hollow = isGloss ? 0.0 : 1.0 - thread.b;
  wool *= isGloss ? 1.0 : ( 0.8 + 0.42 * thread.a ) * ( 1.0 - ( isKnit || vKind.x > 2.5 ? 0.62 : 0.2 ) * hollow );
  diffuseColor = vec4( wool, 1.0 );
`

/** Turns the slopes of the picture to the direction of the threads, without tangents in the mesh. */
const BUMP = /* glsl */ `
  float eyeAway = length( vViewPosition );
  if ( ! isGloss ) {
    vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition );
    vec2 tx = dFdx( vThread ), ty = dFdy( vThread );
    vec3 a = cross( py, normal ), b = cross( normal, px );
    vec3 t = a * tx.x + b * ty.x, s = a * tx.y + b * ty.y;
    float most = max( dot( t, t ), dot( s, s ) );
    if ( most > 0.0 ) {
      vec2 slope = ( thread.rg * 2.0 - 1.0 ) * inversesqrt( most );
      normal = normalize( normal + ( t * slope.x + s * slope.y ) * faceDirection );
    }
  }
`

const SURFACE = /* glsl */ `
  float edge = 1.0 - abs( dot( normalize( vNormal ), normalize( vViewPosition ) ) );
  // Fibres stand out from the outline: a soft light line, and very near also a ragged one.
  rim = isGloss ? 0.0 : edge * edge * edge;
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.5 + 0.05, rim * ( 0.35 + 0.65 * thread.a ) );
  float ragged = isGloss ? 0.0 : smoothstep( 0.8, 1.0, edge ) * smoothstep( 9.0, 4.0, eyeAway );
  diffuseColor.a = 1.0 - ragged * step( 0.35, thread.a ) * 0.75;
  diffuseColor.a *= 1.0 - smoothstep( ${FADE}.0, ${FAR - 4}.0, distance( vWPos, cameraPosition ) );
  occlusion = mix( 0.6, 1.0, smoothstep( 0.0, 0.7, vHeight ) );
  roughnessFactor = isGloss ? 0.22 : 0.95;
`

const SNOW_AND_ROOMS = /* glsl */ `
  float up = inverseTransformDirection( normal, viewMatrix ).y;
  bool isIndoors = mod( floor( vStyle / 64.0 ), 4.0 ) > 0.5 || vStyle > 65535.0;
  if ( ! isIndoors && ! isGloss ) {
    float flakes = smoothstep( 0.55, 0.95, up ) * smoothstep( 0.6, 1.0, vHeight ) * smoothstep( 0.52, 0.72, vnoise( vThread * 2.1 ) * 0.65 + thread.a * 0.35 );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.84, 0.94 ), flakes * 0.7 );
  }
`
/** Frost on the figures of the frozen town: more on what looks up, with a cold light at the outline. `at` is a place on the wool in stitches. */
export const frost = (at) => /* glsl */ `
  float cold = 1.0 - awakeAt( vWPos.xz );
  if ( cold > 0.001 ) {
    float lies = inverseTransformDirection( normal, viewMatrix ).y;
    float hoar = smoothstep( 0.3, 0.75, vnoise( (${at}) * 1.3 ) * 0.4 + vnoise( (${at}) * 0.3 ) * 0.4 + 0.45 * lies );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.68, 0.78, 0.96 ), cold * ( 0.16 + 0.54 * hoar ) );
    totalEmissiveRadiance += vec3( 0.1, 0.17, 0.36 ) * cold * edge * edge;
    float star = hash21( floor( (${at}) * 1.7 ) );
    totalEmissiveRadiance += vec3( 0.8, 0.9, 1.2 ) * cold * hoar * step( 0.965, star ) * smoothstep( 0.7, 1.0, sin( star * 900.0 + dot( cameraPosition, vec3( 3.1, 2.3, 2.7 ) ) ) ) * smoothstep( 14.0, 5.0, length( vViewPosition ) );
  }
`
/** The lamps in a bus or a room are not in the light field, see people/material.js. */
export const ROOM_LIGHT = /* glsl */ `
  if ( isIndoors ) {
    float above = 0.5 + 0.5 * up;
    float strong = vStyle > 65535.0 ? 0.5 : mod( floor( vStyle / 64.0 ), 2.0 ) > 0.5 ? 0.45 : 0.16;
    totalEmissiveRadiance += diffuseColor.rgb * vec3( 1.0, 0.8, 0.58 ) * strong * ( 0.35 + above * above );
  }
`
/** A button shows the lamps above the viewer as a small spot. */
export const SHINE = /* glsl */ `
  if ( isGloss ) {
    vec3 toEye = normalize( vViewPosition );
    vec3 above = normalize( viewMatrix[ 1 ].xyz + toEye * 0.9 + vec3( -0.35, 0.0, 0.0 ) );
    totalEmissiveRadiance += vec3( 1.0, 0.92, 0.82 ) * smoothstep( 0.955, 0.985, dot( reflect( - toEye, normal ), above ) ) * 0.85;
  }
`

/** Puts the pose of the crowd into a vertex shader with POSE_VERTEX. The shader also needs absent(). */
export const posed = (shader) => shader
  .replace('#include <skinbase_vertex>', `
    float ofHead = shareOf( ${BONES.head}.0, ${BONES.lip}.0 );
    mat3 turnedHead = headTurn( ofHead + 0.45 * shareOf( ${BONES.neck}.0, ${BONES.neck}.0 ) );
    mat3x4 posedBy = poseAt( pose.y );
    if ( pose.z < 1.0 ) posedBy = poseAt( pose.x ) * ( 1.0 - pose.z ) + posedBy * pose.z;`)
  .replace('#include <skinnormal_vertex>', 'objectNormal = normalize( vec4( turnedHead * objectNormal, 0.0 ) * posedBy );')
  .replace('#include <skinning_vertex>', 'transformed = absent() ? vec3( 0.0 ) : stooped( vec4( transformed, 1.0 ) * posedBy );')

let pictures
/** The pictures of all felt figures. They are made once, when the first figure needs them. */
export const wool = () => (pictures ??= { yarns: yarnTexture(), charts: chartTexture() })

/**
 * Felt and wool for everything in the snow globe. With `bones`, the poses of people/clips.js, it draws a crowd in the way of people/material.js.
 * Without them it draws a skinned mesh of three.js.
 */
export function feltMaterial(field, { bones, pivot } = {}) {
  const { yarns, charts } = wool()
  // One can look into a coat from below when somebody sits.
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95, alphaToCoverage: true, side: THREE.DoubleSide })
  lit(material, field, {
    vertexPars: COMMON_VERTEX + (bones ? POSE_VERTEX + DRESS_VERTEX : ''),
    vertex: 'vHeight = transformed.y;',
    pars: FRAGMENT + (bones ? 'flat varying float vStyle;' : ''),
    surface: SURFACE + (bones ? SNOW_AND_ROOMS : '') + (field.pars ? frost('vThread') : ''),
    emissive: SHINE + (bones ? ROOM_LIGHT : ''),
    uniforms: { yarns: { value: yarns }, charts: { value: charts }, ...(bones && { boneRows: { value: bones }, neckPivot: { value: pivot } }) },
  })
  // people.js sends them to the GPU before the first figure comes.
  material.userData.shared = { clothes: yarns, clothesNormals: charts }
  const withLight = material.onBeforeCompile
  material.onBeforeCompile = (shader) => {
    withLight(shader)
    // A single fibre is thinner than a pixel from some metres on, so it becomes shorter there.
    const thinned = (at) => `transformed += normal * fibre * smoothstep( 7.0, 3.0, distance( cameraPosition, ( modelMatrix * ${at} ).xyz ) );`
    if (bones) {
      shader.vertexShader = posed(shader.vertexShader)
        .replace('#include <begin_vertex>', `vec3 transformed = position * ${REACH.toFixed(3)};
          sew();
          colour();
          ${thinned('instanceMatrix[ 3 ]')}
          transformed = neckPivot + turnedHead * ( transformed - neckPivot );`)
    } else {
      shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nsew();\n${thinned('boneMatX[ 3 ]')}`)
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_fragment>', COLOUR)
      .replace('#include <normal_fragment_maps>', BUMP)
  }
  const key = material.customProgramCacheKey
  material.customProgramCacheKey = () => `felt|${Boolean(bones)}|${key()}`
  return material
}
