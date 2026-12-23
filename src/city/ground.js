import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { DIR } from '../square/layout.js'
import { TILE } from '../tiles/grid.js'
import { PAINT } from './markings/shader.js'
import { LAID } from './streets/shader.js'
import { WEAR_BORDER, WEAR_SPAN } from './wear.js'

/**
 * Asphalt and slabs. Their textures have the relief in red and green, and the
 * brightness around 0.5 in blue. One texture each keeps the shader below 16 units.
 */
const PAVING = /* glsl */ `
  struct Paving { vec3 colour; vec3 relief; float height; float rough; };
  // The streets of the old town are nearly parallel, and the slabs lie along them.
  const mat2 TOWN = mat2( ${DIR[0].toFixed(4)}, ${(-DIR[1]).toFixed(4)}, ${DIR[1].toFixed(4)}, ${DIR[0].toFixed(4)} );
  vec3 reliefOf( vec3 t ) {
    vec2 n = t.xy * 2.0 - 1.0;
    return vec3( t.xy, sqrt( max( 0.0, 1.0 - dot( n, n ) ) ) * 0.5 + 0.5 );
  }
  const Paving NO_PAVING = Paving( vec3( 0.0 ), vec3( 0.5, 0.5, 1.0 ), 0.5, 0.6 );
  // Most pixels skip these two. 'px' and 'py' are the steps to the next pixels, because a texture cannot find them in a branch.
  Paving tarmac( vec2 p, vec2 px, vec2 py, float broad, float worn, float away ) {
    // Two scales in turn, so that a long street has no visible repetition.
    const mat2 OTHER = mat2( 0.8, 0.6, -0.6, 0.8 ) * 0.29;
    vec3 t = mix( textureGrad( asphalt, p * 0.37, px * 0.37, py * 0.37 ), textureGrad( asphalt, OTHER * p + 0.37, OTHER * px, OTHER * py ), smoothstep( 0.42, 0.58, broad ) ).rgb;
    float wet = smoothstep( 0.3, 1.0, worn );
    vec3 colour = mix( vec3( 0.074, 0.077, 0.084 ), vec3( 0.044, 0.046, 0.053 ), wet ) * pow( t.b * 2.0, 2.0 );
    float near = 1.0 - smoothstep( 18.0, 45.0, away );
    // Repairs: some rectangles of newer asphalt with a sealed edge.
    vec2 q = TOWN * p / 7.0;
    vec2 cell = floor( q );
    vec2 half2 = vec2( 0.12 + 0.2 * hash21( cell + 3.0 ), 0.08 + 0.12 * hash21( cell + 9.0 ) );
    vec2 off = abs( fract( q ) - 0.5 ) - half2;
    float edge = max( off.x, off.y ) * 7.0;
    float repair = step( 0.72, hash21( cell ) );
    colour *= 1.0 - 0.35 * repair * ( 1.0 - smoothstep( -0.02, 0.02, edge ) );
    colour *= 1.0 - 0.6 * repair * near * ( 1.0 - smoothstep( 0.02, 0.05, abs( edge ) ) );
    float line = abs( fbm( p * 0.55 + 31.0 ) - 0.5 );
    float crack = ( 1.0 - smoothstep( 0.003, 0.005 + 0.5 * ( length( px ) + length( py ) ), line ) ) * smoothstep( 0.5, 0.62, vnoise( p * 0.21 + 8.0 ) );
    colour *= 1.0 - 0.7 * crack * near;
    return Paving( colour, reliefOf( t ), t.b, mix( 0.68, 0.4, wet ) );
  }
  Paving pavers( vec2 p, vec2 px, vec2 py, float fine ) {
    const mat2 ALONG = TOWN * 0.7;
    vec3 t = textureGrad( slab, ALONG * p, ALONG * px, ALONG * py ).rgb;
    return Paving( vec3( 0.17, 0.163, 0.158 ) * pow( t.b * 2.0, 1.5 ) * ( 0.8 + 0.4 * fine ), reliefOf( t ), t.b, 0.6 );
  }
`

/** Ground of one tile. `wear` is the map from wear.js, and `marks` the one from markings/. */
export function createGroundMaterial(field, { tex, samplers }, wear, marks, tx, tz) {
  const origin = new THREE.Vector2(tx * TILE - WEAR_BORDER, tz * TILE - WEAR_BORDER)
  const material = new THREE.MeshStandardMaterial({ roughness: 0.9 })
  // The owner of the material disposes of the map with it.
  material.userData.maps = [wear, marks]
  return lit(material, field, {
    uniforms: { wear: { value: wear }, wearOrigin: { value: origin }, marks: { value: marks }, snow_c: tex.snow_c, snow_n: tex.snow_n, cobble: tex.cobble, cobble_n: tex.cobble_n, asphalt: tex.asphalt, slab: tex.slab },
    pars: `uniform sampler2D wear;\nuniform vec2 wearOrigin;\n${samplers('snow_c', 'snow_n', 'cobble', 'cobble_n', 'asphalt', 'slab')}\n${PAVING}\n${PAINT}\n${LAID}`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      vec4 map = texture2D( wear, ( p - wearOrigin ) / ${WEAR_SPAN.toFixed(1)} );
      // The kinds of ground are the corners of a square, see surfaces.js. The middle is the kerb.
      float kerb = smoothstep( 0.35, 0.75, 1.0 - 2.0 * max( abs( map.b - 0.5 ), abs( map.a - 0.5 ) ) );
      vec2 kind = smoothstep( 0.35, 0.65, map.ba );
      float soft = ( 1.0 - kind.x ) * ( 1.0 - kind.y );
      float tar = kind.x * ( 1.0 - kind.y );
      float flags = ( 1.0 - kind.x ) * kind.y;
      float away = length( cameraPosition - vWPos );
      float broad = fbm( p * 0.16 );
      float fine = fbm( p * 1.3 );
      float patchy = ( broad - 0.5 ) * 0.7 + ( fine - 0.5 ) * 0.5;
      // Nobody walks on a lawn, so the snow there has no worn patches.
      float worn = clamp( map.r * 1.5 + patchy * mix( 1.0, min( 1.0, map.r * 2.5 ), soft ), 0.0, 1.0 );
      vec4 sett = texture2D( cobble, p * 0.36 );
      float stone = sett.a;
      // Snow stays in the joints and goes first from the top of each stone.
      float cover = smoothstep( 0.0, 0.3, ( 1.0 - worn ) * 1.25 - stone * 0.62 + 0.05 );
      float grit = mix( vnoise( p * 9.0 ), 0.5, smoothstep( 15.0, 50.0, away ) );
      float crumbs = mix( fbm( p * 5.0 ), 0.5, smoothstep( 12.0, 40.0, away ) );
      vec2 stepX = dFdx( p ), stepY = dFdy( p );
      Laid laid = laidAt( p - wearOrigin - ${WEAR_BORDER.toFixed(1)}, stepX, stepY );
      Paving road = NO_PAVING, slabs = NO_PAVING;
      if ( tar > 0.0 && laid.share < 1.0 ) {
        road = tarmac( p, stepX, stepY, broad, worn, away );
        // Tyres take the paint off the top of the stones, and some patches are thin.
        float paint = paintAt( p - wearOrigin - ${WEAR_BORDER.toFixed(1)}, stepX, stepY );
        paint *= 0.9 - 0.45 * smoothstep( 0.45, 0.75, crumbs * 0.6 + broad * 0.5 ) - 0.25 * smoothstep( 0.55, 0.8, road.height );
        road.colour = mix( road.colour, vec3( 0.6, 0.61, 0.61 ), paint );
        road.rough = mix( road.rough, 0.6, paint );
      }
      if ( flags > 0.0 && laid.share < 1.0 ) slabs = pavers( p, stepX, stepY, fine );
      cover = mix( cover, smoothstep( 0.0, 0.4, ( 1.0 - worn ) * 1.25 - 0.2 * grit - 0.34 * crumbs - 0.3 * road.height + 0.13 ), tar );
      cover = mix( cover, smoothstep( 0.0, 0.3, ( 1.0 - worn ) * 1.2 - 0.62 * slabs.height ), flags );
      cover = mix( cover, 1.0 - 0.45 * smoothstep( 0.6, 1.0, worn ) * grit, soft );
      cover = mix( cover, 0.45 + 0.4 * smoothstep( 0.4, 0.65, fine ), kerb );
      // Swept stones keep snow in some joints and in thin patches.
      cover = mix( cover, smoothstep( 0.0, 0.3, ( 1.0 - worn ) * 1.2 - 0.3 * laid.top - 0.24 * crumbs - 0.08 ), laid.share );
      vec3 snowC = mix( vec3( 0.68, 0.74, 0.84 ), vec3( 0.86, 0.89, 0.95 ), fine ) * mix( 0.9, 1.05, texture2D( snow_c, p * 0.23 ).r );
      snowC *= mix( vec3( 1.0 ), vec3( 0.62, 0.58, 0.54 ), smoothstep( 0.25, 0.85, worn ) );
      // Wheels press salt and dirt into the snow on a street.
      snowC *= 1.0 - 0.45 * tar * smoothstep( 0.2, 0.6, worn );
      vec3 bare = sett.rgb * 0.62;
      bare = mix( bare, road.colour, tar );
      bare = mix( bare, slabs.colour, flags );
      bare = mix( bare, vec3( 0.13, 0.1, 0.075 ) * ( 0.6 + 0.8 * grit ), soft );
      bare = mix( bare, vec3( 0.33, 0.33, 0.34 ) * ( 0.8 + 0.4 * grit ), kerb );
      // Salt and melted snow make some patches darker.
      bare = mix( bare, laid.colour * mix( 1.12, 0.72, smoothstep( 0.35, 0.65, broad ) ) * ( 0.85 + 0.3 * grit ), laid.share );
      diffuseColor.rgb = mix( bare, snowC, cover );
      roughnessFactor = 0.42 + 0.3 * fine;
      roughnessFactor = mix( roughnessFactor, road.rough, tar );
      roughnessFactor = mix( roughnessFactor, 0.55 + 0.25 * fine, flags );
      roughnessFactor = mix( roughnessFactor + 0.4 * soft, 0.7, kerb );
      roughnessFactor = mix( roughnessFactor, mix( 0.62, 0.4, smoothstep( 0.35, 0.65, broad ) ) + 0.2 * ( 1.0 - laid.top ), laid.share );
      roughnessFactor = mix( roughnessFactor, 0.86, cover );
      vec3 snowN = bump( normal, texture2D( snow_n, p * 0.31 ).xyz, p, 0.95 );
      // Trampled snow: overlapping footprints as a second, coarser relief.
      snowN = bump( snowN, texture2D( snow_n, p.yx * 0.83 + 0.4 ).xyz, p.yx, 0.7 * smoothstep( 0.05, 0.5, worn ) );
      float cobbled = kind.x * kind.y * ( 1.0 - kerb ) * ( 1.0 - laid.share );
      vec3 stoneN = bump( normal, texture2D( cobble_n, p * 0.36 ).xyz, p, cobbled );
      stoneN = bump( stoneN, road.relief, p, 0.7 * tar * ( 1.0 - kerb ) * ( 1.0 - laid.share ) );
      stoneN = bump( stoneN, slabs.relief, TOWN * p, 0.8 * flags * ( 1.0 - kerb ) * ( 1.0 - laid.share ) );
      normal = normalize( mix( stoneN, snowN, cover ) );
      occlusion = 1.0 - map.g * 0.75;
    `,
    emissive: /* glsl */ `
      // Single ice crystals catch the light as the viewer moves.
      vec2 cell = floor( vWPos.xz * 55.0 );
      vec3 toEye = normalize( cameraPosition - vWPos );
      float spark = pow( clamp( sin( hash21( cell ) * 400.0 + dot( toEye, vec3( 37.0, 11.0, 29.0 ) ) * 6.0 ), 0.0, 1.0 ), 60.0 ) * step( 0.93, hash21( cell + 7.0 ) );
      float reach = exp( - length( cameraPosition - vWPos ) * 0.22 );
      totalEmissiveRadiance += spark * reach * cover * fieldAt( vWPos + vec3( 0.0, 1.0, 0.0 ) ).color * 0.5;
    `,
  })
}

/** The Emajõgi in December: dark open water, with thin snowy ice along the banks. */
export function createWaterMaterial(field, materials) {
  return lit(new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0, envMapIntensity: 1.2 }), field, {
    pars: materials.samplers('snow_n'),
    uniforms: { snow_n: materials.tex.snow_n },
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      // Every pond is higher than the river, and it is frozen all over.
      float pond = step( -7.2, vWPos.y );
      float depth = vWPos.y - lfBed( p );
      float sheet = fbm( p * 0.07 ) * 1.1 + 0.35 * fbm( p * 0.6 );
      float ice = smoothstep( 0.0, 0.1, sheet - 0.42 - 0.22 * depth );
      ice = max( ice, pond );
      float dust = ice * smoothstep( 0.42, 0.7, fbm( p * 0.33 + 5.0 ) + 0.25 * ice - 0.27 * pond );
      diffuseColor.rgb = mix( vec3( 0.012, 0.018, 0.026 ), mix( vec3( 0.16, 0.21, 0.27 ), vec3( 0.2, 0.225, 0.25 ) * ( 0.75 + 0.6 * fbm( p * 0.9 ) ), pond ), ice );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.7, 0.76, 0.86 ), dust );
      roughnessFactor = clamp( 0.1 + ice * 0.22 + dust * 0.6 + pond * 0.3, 0.05, 1.0 );
      normal = bump( normal, texture2D( snow_n, p * 0.05 ).xyz, p, 0.12 + dust * 0.4 );
    `,
  })
}

export function createIceMaterial(field, materials) {
  return lit(new THREE.MeshStandardMaterial({ roughness: 0.1, metalness: 0, envMapIntensity: 1.5 }), field, {
    pars: materials.samplers('snow_n'),
    uniforms: { snow_n: materials.tex.snow_n },
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      float cloud = fbm( p * 0.5 );
      // Skate marks: thin curved lines at several angles.
      float marks = 0.0;
      for ( int i = 0; i < 5; i ++ ) {
        float a = float( i ) * 0.71;
        vec2 q = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * p;
        float l = q.y + sin( q.x * 0.33 + a * 3.0 ) * 1.6;
        float id = floor( l * 3.0 );
        float line = 1.0 - smoothstep( 0.0, 0.05, abs( fract( l * 3.0 ) - 0.5 ) );
        marks += line * step( 0.55, hash21( vec2( id, float( i ) ) ) ) * smoothstep( 0.35, 0.65, vnoise( vec2( q.x * 0.4, id ) ) );
      }
      marks = clamp( marks, 0.0, 1.0 );
      float dust = smoothstep( 0.56, 0.78, fbm( p * 1.1 + 9.0 ) );
      diffuseColor.rgb = mix( vec3( 0.2, 0.29, 0.36 ), vec3( 0.36, 0.46, 0.54 ), cloud );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.84, 0.92 ), max( marks * 0.55, dust * 0.7 ) );
      roughnessFactor = clamp( 0.09 + marks * 0.35 + dust * 0.6 + cloud * 0.08, 0.05, 1.0 );
      normal = bump( normal, texture2D( snow_n, p * 0.12 ).xyz, p, 0.05 + dust * 0.4 );
    `,
  })
}
