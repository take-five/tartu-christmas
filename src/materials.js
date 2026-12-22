import * as THREE from 'three'
import { createWaterMaterial } from './city/ground.js'
import { createBrickMaterial } from './landmarks/brick.js'
import { createBulbMaterial } from './light/Bulbs.js'
import { lit } from './light/LightField.js'

const loader = new THREE.TextureLoader()
const texture = (name, srgb, anisotropy) => loader.loadAsync(`./tex/${name}.jpg`).then((t) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = anisotropy
  return t
})

const NORMAL_FROM_MAP = /* glsl */ `
  // Tangent frame from screen derivatives, so world-space UVs need no tangent attribute.
  vec3 bump( vec3 n, vec3 t, vec2 uv, float k ) {
    vec3 q0 = dFdx( - vViewPosition ), q1 = dFdy( - vViewPosition );
    vec2 s0 = dFdx( uv ), s1 = dFdy( uv );
    vec3 q1p = cross( q1, n ), q0p = cross( n, q0 );
    vec3 T = q1p * s0.x + q0p * s1.x, B = q1p * s0.y + q0p * s1.y;
    float d = max( dot( T, T ), dot( B, B ) );
    float s = d == 0.0 ? 0.0 : inversesqrt( d );
    vec3 m = t * 2.0 - 1.0;
    return normalize( T * ( m.x * s * k ) + B * ( m.y * s * k ) + n * m.z );
  }
`

export async function createMaterials(field, anisotropy) {
  const names = ['snow_c', 'snow_n', 'cobble_c', 'cobble_n', 'cobble_h', 'asphalt', 'slab', 'roof_c', 'roof_n', 'plaster_c', 'plaster_n', 'wood_c', 'wood_n']
  const loaded = await Promise.all(names.map((n) => texture(n, n.endsWith('_c'), anisotropy)))
  const tex = Object.fromEntries(names.map((n, i) => [n, { value: loaded[i] }]))
  const standard = (options) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...options })
  const use = (...list) => Object.fromEntries(list.map((n) => [n, tex[n]]))
  const samplers = (...list) => list.map((n) => `uniform sampler2D ${n};`).join('\n') + NORMAL_FROM_MAP

  const varyUv = { vertexPars: 'varying vec2 vM;', vertex: 'vM = uv;' }

  const plaster = lit(standard(), field, {
    ...varyUv,
    uniforms: use('plaster_c', 'plaster_n'),
    pars: `varying vec2 vM;\n${samplers('plaster_c', 'plaster_n')}`,
    surface: /* glsl */ `
      float grain = dot( texture2D( plaster_c, vM * 0.33 ).rgb, vec3( 0.333 ) );
      float stain = fbm( vM * vec2( 0.55, 0.16 ) );
      diffuseColor.rgb *= mix( 0.82, 1.1, smoothstep( 0.1, 0.7, grain ) ) * mix( 0.86, 1.06, stain );
      // Lime paint is less saturated than the photos suggest under warm lamps.
      diffuseColor.rgb = mix( vec3( dot( diffuseColor.rgb, vec3( 0.3, 0.59, 0.11 ) ) ), diffuseColor.rgb, 0.74 );
      // Damp and splashed dirt near the ground.
      float above = vWPos.y - lfGround( vWPos.xz );
      float low = 1.0 - smoothstep( 0.0, 1.5 + stain, above );
      diffuseColor.rgb *= 1.0 - low * 0.3;
      occlusion = mix( 1.0, 0.6, 1.0 - smoothstep( 0.0, 0.9, above ) );
      normal = bump( normal, texture2D( plaster_n, vM * 0.33 ).xyz, vM, 0.5 );
    `,
  })

  const roof = lit(standard({ roughness: 0.8 }), field, {
    ...varyUv,
    uniforms: use('roof_c', 'roof_n', 'snow_n'),
    pars: `varying vec2 vM;\n${samplers('roof_c', 'roof_n', 'snow_n')}`,
    surface: /* glsl */ `
      vec3 tile = texture2D( roof_c, vM * 0.42 ).rgb;
      float drift = fbm( vWPos.xz * 0.35 ) + 0.35 * vnoise( vM * vec2( 3.0, 0.7 ) );
      float cover = smoothstep( 0.34, 0.5, drift );
      vec3 tileN = bump( normal, texture2D( roof_n, vM * 0.42 ).xyz, vM, 1.0 );
      vec3 snowN = bump( normal, texture2D( snow_n, vM * 0.3 ).xyz, vM, 0.5 );
      diffuseColor.rgb = mix( diffuseColor.rgb * ( 0.5 + 1.4 * dot( tile, vec3( 0.333 ) ) ), vec3( 0.78, 0.82, 0.9 ), cover );
      normal = normalize( mix( tileN, snowN, cover ) );
    `,
  })

  const snow = lit(standard({ roughness: 0.85 }), field, {
    uniforms: use('snow_n'),
    pars: samplers('snow_n'),
    surface: 'normal = bump( normal, texture2D( snow_n, vWPos.xz * 0.45 ).xyz, vWPos.xz, 0.8 );',
    // Distant tiles draw lamp glass with this material. Its colours are brighter than white.
    emissive: 'totalEmissiveRadiance += max( vColor.rgb - 1.0, 0.0 );\ndiffuseColor.rgb = min( diffuseColor.rgb, 1.0 );',
  })

  const wood = lit(standard({ roughness: 0.75 }), field, {
    ...varyUv,
    uniforms: use('wood_c', 'wood_n'),
    pars: `varying vec2 vM;\n${samplers('wood_c', 'wood_n')}`,
    surface: /* glsl */ `
      diffuseColor.rgb *= texture2D( wood_c, vM.yx * 0.7 ).rgb * 2.4;
      normal = bump( normal, texture2D( wood_n, vM.yx * 0.7 ).xyz, vM.yx, 0.9 );
    `,
  })

  const paint = lit(standard({ roughness: 0.55 }), field)
  const metal = lit(standard({ roughness: 0.42, metalness: 0.75 }), field)
  const fabric = lit(standard({ roughness: 0.95, side: THREE.DoubleSide }), field)
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true })

  const materials = { tex, samplers, plaster, roof, snow, wood, paint, metal, fabric, glow, window: windowMaterial(field), pane: paneMaterial(field), bulbs: createBulbMaterial() }
  return { ...materials, water: createWaterMaterial(field, materials), brick: createBrickMaterial(field, materials) }
}

/** Clear glass for pavilions and lanterns. */
const paneMaterial = (field) => lit(new THREE.MeshStandardMaterial({
  color: '#9fb4c4', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.5,
}), field)

// Each pane traces the view ray into a box-shaped room behind it. This gives
// depth and parallax without any interior geometry.
function windowMaterial(field) {
  return lit(new THREE.MeshStandardMaterial({ color: '#05070b', roughness: 0.08, envMapIntensity: 1.6 }), field, {
    vertexPars: 'attribute vec4 win;\nvarying vec4 vWin;\nvarying vec2 vPane;\nvarying vec3 vWN;',
    vertex: 'vWin = win; vPane = uv; vWN = normalize( mat3( modelMatrix ) * normal );',
    pars: 'varying vec4 vWin;\nvarying vec2 vPane;\nvarying vec3 vWN;',
    emissive: /* glsl */ `
      {
        float seed = vWin.z, on = vWin.w;
        vec3 N = normalize( vWN );
        vec3 T = normalize( cross( vec3( 0, 1, 0 ), N ) );
        vec3 V = normalize( vWPos - cameraPosition );
        vec3 d = vec3( dot( V, T ), V.y, - dot( V, N ) );
        vec3 room = vec3( max( 1.7, vWin.x * 0.75 ), 1.6, 3.2 + 2.0 * fract( seed * 7.7 ) );
        vec3 p = vec3( ( vPane - 0.5 ) * vWin.xy, 0.0 );
        p.x += ( fract( seed * 3.1 ) - 0.5 ) * 0.8;
        p.y -= 0.1;
        vec3 inv = 1.0 / ( d + vec3( 1e-5 ) );
        float tx = ( sign( d.x ) * room.x - p.x ) * inv.x;
        float ty = ( sign( d.y ) * room.y - p.y ) * inv.y;
        float tz = room.z * inv.z;
        float t = min( tx, min( ty, tz ) );
        vec3 h = p + d * t;
        vec3 wall = mix( vec3( 0.75, 0.62, 0.45 ), vec3( 0.55, 0.6, 0.55 ), fract( seed * 5.3 ) );
        if ( t == ty ) wall = d.y > 0.0 ? vec3( 0.85, 0.8, 0.7 ) : vec3( 0.28, 0.17, 0.1 );
        if ( t == tz ) {
          // Shelves, frames and furniture against the back wall.
          vec2 g = h.xy * vec2( 1.6, 2.2 ) + seed * 40.0;
          float block = step( 0.45, hash21( floor( g ) ) ) * step( 0.12, fract( g.x ) ) * step( 0.16, fract( g.y ) );
          wall = mix( wall, mix( vec3( 0.16, 0.09, 0.05 ), vec3( 0.62, 0.4, 0.24 ), hash21( floor( g ) + 3.0 ) ), block * step( h.y, 0.55 ) );
        }
        vec3 lamp = vec3( ( fract( seed * 11.0 ) - 0.5 ) * 1.2, 1.05, room.z * 0.5 );
        float fall = 1.0 / ( 0.5 + dot( h - lamp, h - lamp ) * 0.55 );
        vec3 tone = mix( vec3( 1.0, 0.46, 0.14 ), vec3( 1.0, 0.68, 0.36 ), fract( seed * 17.0 ) );
        vec3 inner = wall * tone * fall * 1.75;
        // Curtains hang just behind the glass at both sides.
        float drape = step( 0.35, fract( seed * 23.0 ) ) * step( vWin.x, 2.2 );
        float edge = smoothstep( 0.26, 0.3, abs( vPane.x - 0.5 ) + 0.03 * sin( vPane.y * 3.0 ) );
        vec3 cloth = tone * ( 0.42 + 0.18 * sin( vPane.x * vWin.x * 55.0 ) );
        inner = mix( inner, cloth, edge * drape );
        float fresnel = 1.0 - 0.75 * pow( 1.0 - clamp( - dot( V, N ), 0.0, 1.0 ), 3.0 );
        totalEmissiveRadiance += inner * on * fresnel;
      }
    `,
  })
}
