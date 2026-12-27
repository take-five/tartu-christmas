import * as THREE from 'three'
import { lit } from '../../../light/LightField.js'
import { FADE, FAR } from '../../../people/levels.js'
import { REACH } from '../../../people/material.js'
import { POSE_VERTEX, ROOM_LIGHT, SHINE, frost, posed } from '../material.js'

/** The bits of the last byte of `ink`, as in tools/globe/figures/kit.py. */
const [GLOSS, FIBRE, CUP, METAL] = [1, 2, 4, 8]
/** Copies of a figure have wool of other colours. */
const DYES = 4
/** Single fibres are thinner than a pixel from here on, in metres. */
const [NEAR, GONE] = [3, 7]

const VERTEX = /* glsl */ `
  attribute vec4 ink;
  uniform vec3 dyes[ ${DYES} ];
  flat varying vec4 vInk;
  flat varying vec3 vWool;
  varying vec2 vThread;
  varying float vHeight;
  bool isPart( float bit ) { return mod( floor( ink.w / bit ), 2.0 ) > 0.5; }
  bool absent() {
    if ( isPart( ${FIBRE}.0 ) && distance( cameraPosition, ( modelMatrix * instanceMatrix[ 3 ] ).xyz ) > ${GONE}.0 ) return true;
    return isPart( ${CUP}.0 ) && ! has( 32.0 );
  }
  void sew() {
    vThread = uv;
    vInk = vec4( pow( ink.rgb / 255.0, vec3( 2.2 ) ), ink.w );
    vStyle = dressB.w;
    // The coats of real people have too many dull colours for a toy, so the coat only chooses one of the dyes.
    vWool = dyes[ int( mod( floor( dressA.x / 5.0 ), ${DYES}.0 ) ) ];
  }
`

const FRAGMENT = /* glsl */ `
  uniform sampler2D wool;
  uniform mediump sampler2D relief;
  flat varying vec4 vInk;
  flat varying vec3 vWool;
  flat varying float vStyle;
  varying vec2 vThread;
  varying float vHeight;
  bool isPart( float bit ) { return mod( floor( vInk.w / bit ), 2.0 ) > 0.5; }
`

/** The colour holds the shadow between the threads. Its alpha is the share of the dye, and for a tuft of fibres its outline. */
const COLOUR = /* glsl */ `
  bool isGloss = isPart( ${GLOSS}.0 );
  bool isFibre = isPart( ${FIBRE}.0 );
  bool isMetal = isPart( ${METAL}.0 );
  vec4 thread = texture2D( wool, vThread );
  diffuseColor = isFibre ? vec4( vInk.rgb, thread.a ) : vec4( thread.rgb * mix( vec3( 1.0 ), vWool, thread.a ), 1.0 );
`

/** Turns the relief to the direction of the picture, without tangents in the mesh. */
const BUMP = /* glsl */ `
  if ( ! isFibre ) {
    vec2 slope = texture2D( relief, vThread ).rg * 2.0 - 1.0;
    vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition );
    vec2 tx = dFdx( vThread ), ty = dFdy( vThread );
    vec3 a = cross( py, normal ), b = cross( normal, px );
    vec3 t = a * tx.x + b * ty.x, s = a * tx.y + b * ty.y;
    float most = max( dot( t, t ), dot( s, s ) );
    if ( most > 0.0 ) normal = normalize( normal * sqrt( max( 0.05, 1.0 - dot( slope, slope ) ) ) + ( t * slope.x + s * slope.y ) * inversesqrt( most ) * faceDirection );
  }
`

const SURFACE = /* glsl */ `
  float edge = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );
  // Fine fibres catch the light along the outline.
  if ( ! isGloss && ! isMetal ) diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.45 + 0.03, edge * edge * edge * 0.6 );
  if ( isFibre ) diffuseColor.a *= 1.0 - smoothstep( ${NEAR}.0, ${GONE}.0, length( vViewPosition ) );
  diffuseColor.a *= 1.0 - smoothstep( ${FADE}.0, ${FAR - 4}.0, distance( vWPos, cameraPosition ) );
  occlusion = mix( 0.62, 1.0, smoothstep( 0.0, 0.6, vHeight ) );
  roughnessFactor = isGloss ? 0.16 : isMetal ? 0.35 : 0.95;
  float up = inverseTransformDirection( normal, viewMatrix ).y;
  bool isIndoors = mod( floor( vStyle / 64.0 ), 4.0 ) > 0.5 || vStyle > 65535.0;
`

/** Felt and wool from a baked picture for the crowd. `dyes` are factors for the colour of the dyed parts. */
export function figureMaterial(field, { colour, relief, bones, pivot, dyes }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95, alphaToCoverage: true, side: THREE.DoubleSide })
  lit(material, field, {
    vertexPars: POSE_VERTEX + VERTEX,
    vertex: 'vHeight = transformed.y;',
    pars: FRAGMENT,
    // The picture has about this many stitches along one side.
    surface: SURFACE + (field.pars ? frost('vThread * 260.0') : ''),
    emissive: SHINE + ROOM_LIGHT,
    uniforms: { wool: { value: colour }, relief: { value: relief }, boneRows: { value: bones }, neckPivot: { value: pivot }, dyes: { value: dyes } },
  })
  // people.js sends them to the GPU before the figure comes.
  material.userData.shared = { clothes: colour, clothesNormals: relief }
  const withLight = material.onBeforeCompile
  material.onBeforeCompile = (shader) => {
    withLight(shader)
    shader.vertexShader = posed(shader.vertexShader).replace('#include <begin_vertex>', `vec3 transformed = position * ${REACH.toFixed(3)};
      sew();
      transformed = neckPivot + turnedHead * ( transformed - neckPivot );`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', COLOUR).replace('#include <normal_fragment_maps>', BUMP)
  }
  const key = material.customProgramCacheKey
  material.customProgramCacheKey = () => `figure|${key()}`
  return material
}

/** The factors that give the dyed wool other colours. The first one keeps the colour of the picture. */
export function dyesOf(own, others) {
  const base = new THREE.Color(own)
  const factor = (hex) => { const c = new THREE.Color(hex); return new THREE.Vector3(c.r / base.r, c.g / base.g, c.b / base.b) }
  return [new THREE.Vector3(1, 1, 1), ...others.map(factor)]
}
