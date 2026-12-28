import * as THREE from 'three'
import { lit } from '../../../light/LightField.js'
import { FADE, FAR } from '../../../people/levels.js'
import { REACH } from '../../../people/material.js'
import { POSE_VERTEX, ROOM_LIGHT, SHINE, frost, posed } from './crowd.js'

/** The bits of the last byte of `ink`, as in tools/globe/figures/kit.py. */
const [GLOSS, FIBRE, CUP, METAL, DYED, LOCK, GLOW, TURNING] = [1, 2, 4, 8, 16, 32, 64, 128]
/** The slots of kit.py, each with a number that spreads the choices of `person()`, and the colours of each slot. */
const SLOTS = { coat: 1, hat: 5, fur: 23, cloth: 97 }
const COLOURS = 4
/** Single fibres are thinner than a pixel from here on, in metres. */
const [NEAR, GONE] = [3, 7]
/** Nothing in a coat shows a finger, so the texture with the poses has no fingers. These are the bones before those of the left hand, and their number. */
const FINGERS = { from: 20, count: 15 }

/** The poses of people/clips.js without the fingers. */
export function handless({ data, width, height }) {
  const kept = [[0, FINGERS.from], [FINGERS.from + FINGERS.count, width / 3 - FINGERS.count]].map((ends) => ends.map((bone) => bone * 12))
  const wide = kept.reduce((sum, [from, to]) => sum + to - from, 0)
  const out = new data.constructor(wide * height)
  for (let y = 0; y < height; y++) {
    const row = y * width * 4
    out.set(data.subarray(row + kept[0][0], row + kept[0][1]), y * wide)
    out.set(data.subarray(row + kept[1][0], row + kept[1][1]), y * wide + kept[0][1])
  }
  return { data: out, width: wide / 4, height }
}
const boneRow = `( skinIndex[ i ] - ( skinIndex[ i ] > ${FINGERS.from - 1}.5 ? ${FINGERS.count}.0 : 0.0 ) )`

const VERTEX = /* glsl */ `
  attribute vec4 ink;
  attribute float part;
  uniform vec3 dyes[ ${COLOURS * Object.keys(SLOTS).length} ];
  flat varying vec4 vInk;
  flat varying vec3 vWool;
  varying vec2 vThread;
  varying float vHeight;
  bool isPart( float bit ) { return mod( floor( ink.w / bit ), 2.0 ) > 0.5; }
  int slotOf() { return int( mod( floor( part / 8.0 ), 4.0 ) ); }
  void sew( int colour ) {
    vThread = uv;
    vInk = vec4( pow( ink.rgb / 255.0, vec3( 2.2 ) ), ink.w );
    vWool = dyes[ slotOf() * ${COLOURS} + colour ];
  }
`

/** The colours of the clothes of a person choose the dyes, the hat and the scarf. */
const DRESS = /* glsl */ `
  uniform vec4 wardrobe;
  // A number from all colours of the person, because those of one garment are only a few and most hats became green.
  float person() { return mod( dressA.x, 997.0 ) + mod( dressA.y, 991.0 ) + mod( dressA.w, 983.0 ) + mod( dressB.x, 977.0 ); }
  int pick( float spread, float count ) { return int( mod( floor( person() / spread ), count ) ); }
  bool absent() {
    if ( isPart( ${FIBRE}.0 ) && ! isPart( ${LOCK}.0 ) && distance( cameraPosition, ( modelMatrix * instanceMatrix[ 3 ] ).xyz ) > ${GONE}.0 ) return true;
    if ( isPart( ${CUP}.0 ) ) return ! has( 32.0 );
    int worn = int( floor( part / 32.0 ) );
    if ( worn == 0 ) return false;
    bool works = has( 32768.0 );
    if ( worn == 8 ) return works || has( 131072.0 );
    if ( worn == 7 ) return ! works;
    if ( worn > 3 ) return worn - 4 != ( works ? 0 : int( wardrobe.z ) + pick( 11.0, wardrobe.w - wardrobe.z ) );
    return worn - 1 != ( works ? 0 : int( wardrobe.x ) + pick( 3.0, wardrobe.y - wardrobe.x ) );
  }
  int colourOf() {
    int slot = slotOf();
    ${Object.values(SLOTS).map((spread, i) => `if ( slot == ${i} ) return pick( ${spread}.0, ${COLOURS}.0 );`).join('\n    ')}
    return 0;
  }
`

/** A thing that does not move has its own number of a colour for each slot. Its place is in the matrix of the copy. */
const STILL = /* glsl */ `
  attribute vec4 look;
  vec3 still() {
    int slot = slotOf();
    sew( int( slot == 0 ? look.x : slot == 1 ? look.y : slot == 2 ? look.z : look.w ) );
    bool isHidden = isPart( ${FIBRE}.0 ) && ! isPart( ${LOCK}.0 ) && distance( cameraPosition, ( modelMatrix * instanceMatrix * vec4( position * ${REACH.toFixed(3)}, 1.0 ) ).xyz ) > ${GONE}.0;
    return isHidden ? vec3( 0.0 ) : position * ${REACH.toFixed(3)};
  }
`

const FRAGMENT = /* glsl */ `
  uniform sampler2D wool;
  uniform mediump sampler2D relief;
  flat varying vec4 vInk;
  flat varying vec3 vWool;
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
  diffuseColor = isFibre ? vec4( thread.rgb * ( isPart( ${DYED}.0 ) ? vInk.rgb * vWool : vInk.rgb ), thread.a ) : vec4( thread.rgb * mix( vec3( 1.0 ), vWool, thread.a ), 1.0 );
`

/** Turns the relief to the direction of the picture, without tangents in the mesh. */
const BUMP = /* glsl */ `
  // A tuft has the light of the wool below it on both sides.
  if ( isFibre ) normal *= faceDirection;
  if ( ! isFibre ) {
    // The pictures of small sizes are smoother than the wool, so the relief is stronger here.
    vec2 slope = ( texture2D( relief, vThread ).rg * 2.0 - 1.0 ) * 1.35;
    vec3 px = dFdx( - vViewPosition ), py = dFdy( - vViewPosition );
    vec2 tx = dFdx( vThread ), ty = dFdy( vThread );
    vec3 a = cross( py, normal ), b = cross( normal, px );
    vec3 t = a * tx.x + b * ty.x, s = a * tx.y + b * ty.y;
    float most = max( dot( t, t ), dot( s, s ) );
    if ( most > 0.0 ) normal = normalize( normal * sqrt( max( 0.05, 1.0 - dot( slope, slope ) ) ) + ( t * slope.x + s * slope.y ) * inversesqrt( most ) * faceDirection );
  }
`

/** People go out of the picture here. */
const FAR_FADE = `diffuseColor.a *= 1.0 - smoothstep( ${FADE}.0, ${FAR - 4}.0, distance( vWPos, cameraPosition ) );`
const SURFACE = /* glsl */ `
  float edge = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );
  bool isWool = ! isGloss && ! isMetal;
  float rim = isWool ? edge * edge * edge : 0.0;
  // Fine fibres catch the light along the outline.
  diffuseColor.rgb = mix( diffuseColor.rgb, diffuseColor.rgb * 1.45 + 0.03, rim * 0.6 );
  // Tufts that point to the viewer look like dirt.
  if ( isFibre && ! isPart( ${LOCK}.0 ) ) diffuseColor.a *= smoothstep( 0.15, 0.5, edge );
  if ( isFibre && ! isPart( ${LOCK}.0 ) ) diffuseColor.a *= 1.0 - smoothstep( ${NEAR}.0, ${GONE}.0, length( vViewPosition ) );
  ${FAR_FADE}
  occlusion = mix( 0.8, 1.0, smoothstep( 0.0, 0.6, vHeight ) ) * ( isWool ? 1.1 : 1.0 );
  roughnessFactor = isGloss ? 0.16 : isMetal ? 0.35 : 0.95;
`
/** Wool lets light through, so the lamps reach the side that is turned away, and most of all the fibres along the outline. Without it a face before a bright stall was dark and violet. Beside a fire this light grows less, or the wool would glow.
 * The lamps are orange. Eyes get used to that near them and still see white snow and white wool, so strong light has more white in it. */
const LAMPS = 'vec3 lfC = lfHere.color * occlusion;'
const SOFT = `${LAMPS}
    float bright = dot( lfC, vec3( 0.2126, 0.7152, 0.0722 ) );
    lfC = mix( lfC, vec3( bright ), 0.2 + 0.4 * smoothstep( 0.1, 1.2, bright ) );
    if ( isWool ) irradiance += lfC * ( 2.1 + 4.5 * rim ) / ( 1.0 + 2.0 * dot( lfC, vec3( 0.3, 0.6, 0.1 ) ) );`
/** The lamps of a thing with its own bones. They are out in the frozen town. `glow` has the light of GLOW and of TURNING, and how awake the thing itself is, from 0 to 1. */
const lamps = (isAwake) => /* glsl */ `
  totalEmissiveRadiance += diffuseColor.rgb * ( isPart( ${GLOW}.0 ) ? glow.x : isPart( ${TURNING}.0 ) ? glow.y : 0.0 ) * ${isAwake};
`
/** A figure that left its own district is still awake. */
const OWN = 'max( awakeAt( vWPos.xz ), glow.z )'
const ROOM = /* glsl */ `
  float up = inverseTransformDirection( normal, viewMatrix ).y;
  bool isIndoors = mod( floor( vStyle / 64.0 ), 4.0 ) > 0.5 || mod( floor( vStyle / 65536.0 ), 2.0 ) > 0.5;
`

/**
 * Felt and wool from a baked picture. `dyes` are factors for the colours of the dyed parts, see dyesOf(). With `bones`, a texture of poses without
 * fingers, it draws a crowd, and `wardrobe` is the range of hats and of scarves, see builds.js. Without them it draws a skinned mesh of three.js,
 * and `glow` is the uniform for its lamps. Without `fades` it can be seen from everywhere. With `isStill` it draws copies of a thing without bones, see things/Copies.js.
 */
export function figureMaterial(field, { colour, relief, bones, pivot, dyes, wardrobe, glow, isStill = false, fades = !isStill }) {
  const material = new THREE.MeshStandardMaterial({ roughness: 0.95, alphaToCoverage: true, side: THREE.DoubleSide })
  lit(material, field, {
    vertexPars: (bones ? POSE_VERTEX.replace('skinIndex[ i ]', boneRow) : '') + VERTEX + (bones ? DRESS : isStill ? STILL : ''),
    // The height in the pose of the model, because the bones of the carriage stand in the world.
    vertex: `vHeight = position.y * ${REACH.toFixed(3)};`,
    pars: FRAGMENT + (bones ? 'flat varying float vStyle;' : glow ? 'uniform vec3 glow;' : ''),
    // The picture has about this many stitches along one side.
    surface: (fades ? SURFACE : SURFACE.replace(FAR_FADE, '')) + (bones ? ROOM : '') + (field.pars ? frost('vThread * 260.0', glow && OWN) : ''),
    emissive: SHINE + (bones ? ROOM_LIGHT : glow ? lamps(field.pars ? OWN : '1.0') : ''),
    uniforms: { wool: { value: colour }, relief: { value: relief }, dyes: { value: dyes }, ...(glow && { glow }), ...(bones && { boneRows: { value: bones }, neckPivot: { value: pivot }, wardrobe: { value: wardrobe } }) },
  })
  // people.js sends them to the GPU before the figure comes.
  material.userData.shared = { clothes: colour, clothesNormals: relief }
  const withLight = material.onBeforeCompile
  material.onBeforeCompile = (shader) => {
    withLight(shader)
    shader.vertexShader = bones
      ? posed(shader.vertexShader).replace('#include <begin_vertex>', `vec3 transformed = position * ${REACH.toFixed(3)};
        sew( colourOf() );
        vStyle = dressB.w;
        // A child has a larger head for its size.
        float young = smoothstep( 0.86, 0.74, length( instanceMatrix[ 1 ].xyz ) );
        transformed = neckPivot + turnedHead * ( transformed - neckPivot ) * ( 1.0 + 0.2 * young * ofHead );`)
      : isStill ? shader.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = still();')
      // The inverse of each bone has the REACH in it.
      : shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
        sew( 0 );
        if ( isPart( ${FIBRE}.0 ) && ! isPart( ${LOCK}.0 ) && distance( cameraPosition, ( modelMatrix * boneMatX[ 3 ] ).xyz ) > ${GONE}.0 ) transformed *= 0.0;`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', COLOUR).replace('#include <normal_fragment_maps>', BUMP).replace(LAMPS, SOFT)
  }
  const key = material.customProgramCacheKey
  material.customProgramCacheKey = () => `figure|${Boolean(bones)}|${isStill}|${fades}|${Boolean(glow)}|${key()}`
  return material
}

/** Four factors for each slot. `dyes` maps a slot to its colours, and the first one is the colour of the picture. */
export function dyesOf(dyes = {}) {
  return Object.keys(SLOTS).flatMap((slot) => {
    const [base, ...others] = (dyes[slot] ?? ['#ffffff']).map((hex) => new THREE.Color(hex))
    return Array.from({ length: COLOURS }, (_, i) => {
      const { r, g, b } = others[i - 1] ?? base
      return new THREE.Vector3(r / base.r, g / base.g, b / base.b)
    })
  })
}
