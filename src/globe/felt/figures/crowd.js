import { BONES } from '../../../people/gaze.js'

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

/** Frost on the figures of the frozen town: more on what looks up, with a cold light at the outline. `at` is a place on the wool in stitches. */
export const frost = (at, awake = 'awakeAt( vWPos.xz )') => /* glsl */ `
  float cold = 1.0 - ${awake};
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
    float strong = mod( floor( vStyle / 65536.0 ), 2.0 ) > 0.5 ? 0.5 : mod( floor( vStyle / 64.0 ), 2.0 ) > 0.5 ? 0.45 : 0.16;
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
