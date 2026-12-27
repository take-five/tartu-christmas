import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { WAKE_PARS } from './wake/shader.js'
import { FERNS, FROST, WINDOW_WAKE, dressBulbsForWake, dressGlow } from './wake/look.js'

/** The light of the lamps is known here. A second look into the light field for each small thing would cost more than the thing. */
const LAMPLIT = ['vec3 lfC = lfHere.color * occlusion;', 'vec3 lfC = lfHere.color * occlusion;\n    totalEmissiveRadiance += flash * lfHere.color;']

/** Adds to a material of lit(): `surface` runs after its own surface and before the light, `vertex` can move `transformed`, and `swap` replaces parts of its text. */
function glaze(material, { pars = '', surface = '', vertex = '', swap = [] }) {
  const { onBeforeCompile } = material
  const key = material.customProgramCacheKey.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    onBeforeCompile.call(material, shader, renderer)
    for (const [from, to] of swap) {
      if (!shader.fragmentShader.includes(from)) throw new Error(`The snow globe expects "${from}" in a shader`)
      shader.fragmentShader = shader.fragmentShader.replace(from, () => to)
    }
    if (pars.includes('vec3 flash')) shader.fragmentShader = shader.fragmentShader.replace(...LAMPLIT)
    if (vertex) shader.vertexShader = shader.vertexShader
      .replace('void main() {', () => `${WAKE_PARS}\nvoid main() {`)
      .replace('#include <begin_vertex>', () => `#include <begin_vertex>\n{${vertex}}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', () => `${pars}\nvoid main() {`)
      .replace('#include <lights_physical_fragment>', () => `{${surface}}\n#include <lights_physical_fragment>`)
  }
  material.customProgramCacheKey = () => `${key()}|globe|${pars}|${surface}|${vertex}|${swap.join()}`
}

/** Pale walls look grey in blue light, so they get more colour. Walls with a strong colour, like brick, get less of it, and orange ones least. */
const RICH = /* glsl */ `
  float most = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ), least = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) );
  float strong = smoothstep( 0.45, 0.9, ( most - least ) / max( most, 0.001 ) );
  // Orange walls and beams burn in the light of the lamps.
  float hue = ( diffuseColor.g - diffuseColor.b ) / max( most - least, 0.001 );
  float orange = strong * smoothstep( 0.1, 0.2, hue ) * ( 1.0 - smoothstep( 0.45, 0.62, hue ) ) * step( diffuseColor.g, diffuseColor.r );
  diffuseColor.rgb = max( vec3( 0.0 ), mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), diffuseColor.rgb, mix( mix( 1.5, 0.82, strong ), 0.5, orange ) ) );`

/** Old brick in cold light: less red, and frost in patches that climb from the ground. */
const BRICK = /* glsl */ `
  diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), diffuseColor.rgb, 0.72 ) * vec3( 1.02, 1.0, 1.08 );
  float rime = smoothstep( 0.5, 0.78, fbm( vWPos.xz * 0.5 + vWPos.y * vec2( 0.31, 0.43 ) ) );
  diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.5, 0.56, 0.74 ), rime * 0.5 );`

/** Each room has a warm light of its own, and somebody or a cat stands behind some of the windows of homes. */
const WINDOW = /* glsl */ `
  float pick = fract( vWin.z * 7.31 );
  vec3 tint = pick < 0.45 ? vec3( 2.3, 1.45, 0.8 ) : pick < 0.68 ? vec3( 2.2, 1.7, 1.15 ) : pick < 0.84 ? vec3( 2.5, 1.15, 0.6 ) : pick < 0.93 ? vec3( 2.3, 1.05, 1.1 ) : vec3( 1.3, 1.65, 1.25 );
  float who = fract( vWin.z * 23.7 );
  if ( vWin.w > 0.5 && vWin.w < 1.2 && who < 0.34 ) {
    vec2 p = vec2( ( vPane.x - 0.5 ) * vWin.x - ( fract( vWin.z * 51.0 ) - 0.5 ) * 0.3, vPane.y * vWin.y );
    float shape;
    if ( who < 0.2 ) shape = min( length( p - vec2( 0.0, 0.98 ) ) - 0.12, max( length( ( p - vec2( 0.0, 0.42 ) ) * vec2( 1.0, 0.55 ) ) - 0.25, p.y - 0.86 ) );
    else {
      vec2 ear = vec2( abs( p.x - 0.03 ) - 0.055, p.y - 0.44 );
      shape = min( min( length( ( p - vec2( 0.0, 0.12 ) ) * vec2( 1.0, 0.7 ) ) - 0.13, length( p - vec2( 0.03, 0.36 ) ) - 0.085 ), max( abs( ear.x ) * 1.8 + ear.y - 0.05, - ear.y - 0.05 ) );
    }
    tint *= mix( 0.16, 1.0, smoothstep( -0.015, 0.03, shape ) );
  }
  totalEmissiveRadiance *= tint;${WINDOW_WAKE}`

/** Few single crystals that flash when the viewer moves. `share` is where there is snow. */
const SPARKLE = /* glsl */ `
  /** What the light of the lamps adds to crystals and to clear ice, see LAMPLIT. */
  vec3 flash = vec3( 0.0 );
  /** The slope of vnoise() over 0.6 cells. It comes from the derivative and needs 4 hashes, where two differences need 16. */
  vec2 slopeAt( vec2 p ) {
    vec2 i = floor( p ), f = p - i;
    vec2 s = f * f * ( 3.0 - 2.0 * f ), d = 3.16 * f * ( 1.0 - f );
    float a = hash21( i ), b = hash21( i + vec2( 1, 0 ) ), c = hash21( i + vec2( 0, 1 ) ), e = hash21( i + vec2( 1, 1 ) );
    return d * vec2( mix( b - a, e - c, s.y ), mix( c - a, e - b, s.x ) );
  }
  float glint( vec3 at, float share ) {
    float away = length( cameraPosition - at );
    // The hash makes rows for large numbers.
    vec2 cell = mod( floor( ( at.xz + at.y * vec2( 0.7, 0.4 ) ) * 34.0 ), 509.0 );
    float seed = hash21( cell );
    if ( share == 0.0 || seed < 0.965 ) return 0.0;
    float turn = sin( seed * 400.0 + dot( normalize( cameraPosition - at ), vec3( 37.0, 11.0, 29.0 ) ) * 5.0 );
    return share * smoothstep( 0.86, 1.0, turn ) * exp( - away * 0.09 );
  }`

/** An icicle has one corner that looks down, its tip. In the frozen town it is longer. */
const LONG_ICICLES = /* glsl */ `
  if ( color.b > 1.0 && color.r < 0.7 && normal.y < -0.9 ) transformed.y -= ( 1.0 - awakeAt( position.xz ) ) * ( 0.12 + 0.5 * fract( sin( dot( position.xz, vec2( 12.9, 78.2 ) ) ) * 437.5 ) );`

const SNOW = /* glsl */ `
  diffuseColor.rgb *= mix( vec3( 0.8, 0.95, 1.15 ), vec3( 1.0 ), awakeAt( vWPos.xz ) );
  if ( max( totalEmissiveRadiance.r, totalEmissiveRadiance.b ) > 0.0 ) totalEmissiveRadiance *= litAt( vWPos.xz );
  float white = smoothstep( 0.36, 0.44, min( diffuseColor.r, diffuseColor.g ) ) * step( vColor.b, 1.0 );
  if ( vColor.b > 1.0 && vColor.r < 0.7 ) {
    // Ice: clear, wet, and with light that comes through from behind.
    vec3 toEye = normalize( vViewPosition );
    float rim = 1.0 - abs( dot( normal, toEye ) );
    diffuseColor.rgb = mix( vec3( 0.16, 0.34, 0.6 ), vec3( 0.72, 0.9, 1.0 ), rim );
    roughnessFactor = 0.12;
    totalEmissiveRadiance = vec3( 0.12, 0.2, 0.34 ) * ( 0.5 + rim );
    flash = vec3( 0.2, 0.14, 0.1 );
  } else if ( white > 0.0 ) {
    // Wide soft lumps, so that a flat roof looks like a cushion.
    vec2 p = ( vWPos.xz + vWPos.y * vec2( 0.31, 0.17 ) ) * mat2( 0.52, 0.3, -0.3, 0.52 );
    p += 0.7 * vnoise( p * 0.6 + 4.0 );
    vec2 slope = slopeAt( p );
    vec3 lump = vec3( slope.x, 0.0, slope.y ) * 0.8 * ( 1.0 - smoothstep( 60.0, 200.0, length( cameraPosition - vWPos ) ) * 0.6 );
    normal = normalize( normal - white * ( viewMatrix * vec4( lump, 0.0 ) ).xyz );
    float crystal = glint( vWPos, white );
    flash = vec3( crystal );
    totalEmissiveRadiance += crystal * vec3( 0.7, 0.75, 1.1 ) * ( 2.2 - 1.2 * awakeAt( vWPos.xz ) );
  }`

/** `fine` of city/ground.js. Its two smallest layers become even where their lumps are smaller than a pixel. */
const FINE = /* glsl */ `
      float fine = vnoise( p * 1.3 ) * 0.5 + vnoise( p * 2.639 + 7.1 ) * 0.27;
      fine += away < 110.0 ? 0.15 * mix( vnoise( p * 5.33 + 3.7 ), 0.5, smoothstep( 70.0, 110.0, away ) ) : 0.075;
      fine += away < 60.0 ? 0.08 * mix( vnoise( p * 10.79 ), 0.5, smoothstep( 35.0, 60.0, away ) ) : 0.04;`

/** Water runs over few walls, and only those and the foot of a wall need its noise. */
const LINES = ['float line = vnoise(', 'float line = vSurf.y == 0.0 && above > 2.5 ? 0.5 : vnoise(']
/** The snow on twigs has lumps of some centimetres. From afar they are smaller than a pixel. */
const TWIGS = ['fbm( vWPos.xz * 4.0 + vWPos.y * vec2( 3.1, -2.3 ) )', '( vViewPosition.z < 60.0 ? mix( fbm( vWPos.xz * 4.0 + vWPos.y * vec2( 3.1, -2.3 ) ), 0.5, smoothstep( 30.0, 60.0, vViewPosition.z ) ) : 0.5 )']

const GROUND = /* glsl */ `
  diffuseColor.rgb *= mix( vec3( 0.78, 0.94, 1.15 ), vec3( 1.0 ), awakeAt( vWPos.xz ) );
  float white = smoothstep( 0.3, 0.6, diffuseColor.b );
  vec2 p = vWPos.xz * mat2( 0.4, 0.22, -0.22, 0.4 );
  p += 0.8 * vnoise( p * 0.5 + 4.0 );
  vec2 slope = slopeAt( p );
  normal = normalize( normal - white * ( viewMatrix * vec4( slope.x * 0.55, 0.0, slope.y * 0.55, 0.0 ) ).xyz );
  float crystal = glint( vWPos, white );
  flash += crystal;
  totalEmissiveRadiance += crystal * vec3( 0.6, 0.65, 1.0 ) * ( 2.4 - 1.4 * awakeAt( vWPos.xz ) );`

/**
 * Smoke and halos are bulbs too, so they need no draw call of their own. `shape.y` from 2 to 3 is smoke with its place in the
 * plume, and from 3 a halo. Both are soft, and smoke rises, grows and fades.
 */
function dressBulbs(material) {
  const swap = (part, from, to) => {
    if (!material[part].includes(from)) throw new Error(`The snow globe expects "${from}" in the shader of the bulbs`)
    material[part] = material[part].replace(from, () => to)
  }
  swap('vertexShader', 'void main() {', `varying float vSoft;
    void main() {
      float rise = fract( time * 0.055 + shape.y );
      bool isSmoke = shape.y >= 2.0 && shape.y < 3.0;
      vSoft = step( 2.0, shape.y );
      vec3 place = position;
      float size = shape.x;
      if ( isSmoke ) {
        place += vec3( 1.5 * rise * rise + 0.3 * sin( rise * 7.0 + shape.y * 40.0 ), 6.5 * rise, 0.8 * rise * rise );
        size *= 0.45 + 2.2 * rise;
      }`)
  swap('vertexShader', 'vec4( position, 1.0 )', 'vec4( place, 1.0 )')
  swap('vertexShader', 'shape.x * 2.6', 'size * 2.6')
  swap('vertexShader', 'float wink = 1.0 - shape.y *', 'float wink = isSmoke ? smoothstep( 0.0, 0.08, rise ) * ( 1.0 - rise ) * ( 1.0 - rise ) : 1.0 - ( 1.0 - vSoft ) * shape.y *')
  swap('fragmentShader', 'void main() {', 'varying float vSoft;\nvoid main() {')
  swap('fragmentShader', 'core + 0.18 * smoothstep( 1.0, 0.2, d )', 'vSoft > 0.5 ? exp( - 4.5 * d * d ) - 0.011 : core + 0.18 * smoothstep( 1.0, 0.2, d )')
}

/** Changes the materials of the city for the snow globe. */
export function dressMaterials(materials, field) {
  dressBulbs(materials.bulbs)
  dressBulbsForWake(materials.bulbs)
  dressGlow(materials.glow)
  glaze(materials.plaster, { surface: RICH + FROST, swap: [LINES] })
  for (const name of ['paint', 'wood', 'fabric']) glaze(materials[name], { surface: RICH + FROST })
  glaze(materials.brick, { surface: BRICK })
  glaze(materials.metal, { surface: FROST })
  glaze(materials.snow, { pars: SPARKLE, surface: SNOW, vertex: LONG_ICICLES })
  glaze(materials.window, { pars: FERNS, surface: WINDOW })
  glaze(materials.bark, { swap: [TWIGS], surface: 'diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.13, 0.07, 0.1 ), 0.55 * ( 1.0 - smoothstep( 0.2, 0.6, diffuseColor.b ) ) );' })
  glaze(materials.spruce, { swap: [['smoothstep( 0.24, 0.32, patches', 'smoothstep( 0.1, 0.2, patches'], ['vec3( 0.62, 0.68, 0.78 )', 'vec3( 0.74, 0.77, 0.88 )']], surface: 'diffuseColor.rgb *= vec3( 1.0, 1.05, 1.15 );' })
  materials.dressGround = (material) => glaze(material, {
    pars: SPARKLE,
    surface: GROUND,
    // Less trodden than in the city: the stones show in patches only.
    swap: [['float worn = clamp( map.r * 1.5 +', 'float worn = clamp( map.r * 0.62 - 0.08 +'], ['vec3( 0.62, 0.58, 0.54 )', 'vec3( 0.86, 0.86, 0.92 )'], ['- 0.24 * crumbs - 0.08 )', '- 0.24 * crumbs + 0.27 )'],
      // The same picture with less work: the fine noise ends at these distances, and the sparks use the light that the ground has anyway.
      ['mix( vnoise( p * 9.0 ), 0.5, smoothstep( 15.0, 50.0, away ) )', 'away < 50.0 ? mix( vnoise( p * 9.0 ), 0.5, smoothstep( 15.0, 50.0, away ) ) : 0.5'],
      ['mix( fbm( p * 5.0 ), 0.5, smoothstep( 12.0, 40.0, away ) )', 'away < 40.0 ? mix( fbm( p * 5.0 ), 0.5, smoothstep( 12.0, 40.0, away ) ) : 0.5'],
      ['totalEmissiveRadiance += spark * reach * cover * fieldAt( vWPos + vec3( 0.0, 1.0, 0.0 ) ).color * 0.5;', 'flash += spark * reach * cover * 0.5;'],
      // WebGL allows 16 textures, and the map of the wake-up needs the place of this one. The noise has the same small differences.
      ['texture2D( snow_c, p * 0.23 ).r', '( 0.62 + 0.4 * fine )'],
      ...(field.noise === 2 ? [] : [['float fine = fbm( p * 1.3 );', FINE]])],
  })
}

/** The frozen Emajõgi: thick clear ice with cracks below the surface, scratches of skates, and snow that the wind has swept together. */
export function createIceSheet(field, { tex, samplers }) {
  return lit(new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0, envMapIntensity: 1.5 }), field, {
    pars: `${samplers('snow_n')}\n${SPARKLE}
      /** Thin lines between cells of ice. */
      float crackAt( vec2 p, float wide ) {
        p += 0.8 * vec2( vnoise( p * 0.9 ), vnoise( p * 0.9 + 9.0 ) );
        float a = abs( vnoise( p * 0.33 ) - 0.5 ), b = abs( vnoise( p * 0.21 + 17.0 ) - 0.5 );
        return max( 1.0 - smoothstep( 0.0, wide, a ), 1.0 - smoothstep( 0.0, wide * 0.7, b ) );
      }`,
    uniforms: { snow_n: tex.snow_n },
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      vec3 look = normalize( vWPos - cameraPosition );
      // What lies deeper moves against the surface when the viewer walks.
      vec2 below = look.xz / max( 0.18, - look.y );
      float away = length( vWPos - cameraPosition );
      float cloud = fbm( ( p + below * 0.5 ) * 0.16 );
      vec3 sheet = mix( vec3( 0.05, 0.17, 0.3 ), vec3( 0.22, 0.44, 0.6 ), smoothstep( 0.25, 0.75, cloud ) );
      float near = 1.0 - smoothstep( 60.0, 160.0, away );
      sheet += vec3( 0.3, 0.42, 0.5 ) * 0.7 * near * crackAt( p + below * 0.45, 0.02 );
      sheet += vec3( 0.12, 0.2, 0.3 ) * near * crackAt( ( p + below * 1.1 ) * 1.4 + 40.0, 0.035 );
      float cut = near * crackAt( p * 0.6 + 80.0, 0.009 );
      float marks = 0.0;
      for ( int i = 0; i < 3; i ++ ) {
        float a = float( i ) * 1.13 + 0.4;
        vec2 q = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * p;
        float l = ( q.y + sin( q.x * 0.21 + a * 3.0 ) * 2.2 ) * 1.7;
        marks += ( 1.0 - smoothstep( 0.0, 0.03 + fwidth( l ), abs( fract( l ) - 0.5 ) ) ) * step( 0.62, hash21( vec2( floor( l ), float( i ) ) ) ) * smoothstep( 0.4, 0.7, vnoise( vec2( q.x * 0.22, floor( l ) ) ) );
      }
      marks = min( 1.0, marks ) * ( 1.0 - smoothstep( 14.0, 45.0, away ) );
      float shore = smoothstep( -0.5, 0.0, lfBed( p ) - lfWater );
      float fine = fbm( p * 1.3 );
      float drift = smoothstep( 0.58, 0.7, fbm( vec2( p.x * 0.05 + p.y * 0.03, p.y * 0.13 - p.x * 0.05 ) + 5.0 ) + 0.16 * ( fine - 0.5 ) + 0.5 * shore );
      diffuseColor.rgb = mix( sheet, vec3( 0.75, 0.84, 0.96 ), max( marks * 0.5, cut * 0.8 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.82, 0.92 ), drift );
      roughnessFactor = clamp( 0.1 + 0.14 * cloud + marks * 0.3 + drift * 0.75, 0.05, 1.0 );
      normal = bump( normal, reliefOf( texture2D( snow_n, p * 0.09 ).xy ), p, 0.06 + drift * 0.6 );
    `,
    // Light goes through the ice, so it is not as dark as water.
    emissive: /* glsl */ `
      totalEmissiveRadiance += sheet * vec3( 0.1, 0.14, 0.2 ) * ( 1.0 - drift ) + glint( vWPos, 0.4 + 0.6 * drift ) * vec3( 0.6, 0.7, 1.0 );
      // The awake river glows from below, more where the ice is clear.
      totalEmissiveRadiance += awakeAt( p ) * ( 1.0 - drift ) * sheet * vec3( 0.04, 0.3, 0.36 ) * smoothstep( 0.3, 0.8, cloud ) + awakeAt( p ) * flareOf( wakeHere( p ) ) * vec3( 0.16, 0.5, 0.5 ) * ( 1.0 - drift );`,
  })
}
