import * as THREE from 'three'
import { createWaterMaterial } from './city/ground.js'
import { BRIGHT, SHEET, TEXT_V, drawLabels } from './city/facade/labels.js'
import { createHedgeMaterial } from './city/fences/hedge/material.js'
import { WALL, loadWalls } from './city/walls.js'
import { createBrickMaterial } from './landmarks/brick.js'
import { createPrintedGlass } from './landmarks/printedGlass.js'
import { createBulbMaterial } from './light/Bulbs.js'
import { lit } from './light/LightField.js'
import { windowMaterial } from './city/facade/glass.js'

const loader = new THREE.TextureLoader()
/** A relief needs two channels, because `reliefOf` finds the third, and the snow has no colour. */
const FORMATS = { snow_c: THREE.RedFormat, snow_n: THREE.RGFormat, cobble_n: THREE.RGFormat, roof_n: THREE.RGFormat, wood_n: THREE.RGFormat }
const texture = (name, srgb, anisotropy, format = THREE.RGBAFormat) => loader.loadAsync(`./tex/${name}`).then((t) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  Object.assign(t, { anisotropy, format })
  return t
})

/** Colours with a height in the fourth channel. The ground reads as many textures as WebGL allows, so two pictures of one stone share one. */
function withHeight(colour, height) {
  const { width, height: rows } = colour.image
  const context = new OffscreenCanvas(width, rows).getContext('2d', { willReadFrequently: true })
  // The first row of a data texture is at the bottom.
  context.setTransform(1, 0, 0, -1, 0, rows)
  const [data, relief] = [colour, height].map(({ image }) => {
    context.drawImage(image, 0, 0)
    return context.getImageData(0, 0, width, rows).data
  })
  for (let i = 0; i < data.length; i += 4) data[i + 3] = relief[i]
  const texture = new THREE.DataTexture(new Uint8Array(data.buffer), width, rows)
  Object.assign(texture, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true })
  Object.assign(texture, { colorSpace: THREE.SRGBColorSpace, anisotropy: colour.anisotropy, needsUpdate: true })
  texture.onUpdate = () => { texture.image.data = null }
  return texture
}

const NORMAL_FROM_MAP = /* glsl */ `
  /** The relief of a texture that has only the red and green part of it. */
  vec3 reliefOf( vec2 xy ) {
    vec2 n = xy * 2.0 - 1.0;
    return vec3( n, sqrt( max( 0.0, 1.0 - dot( n, n ) ) ) ) * 0.5 + 0.5;
  }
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

/** The text sheet as one channel, which needs a quarter of the memory of a picture with colours. */
function labelSheet(labels, anisotropy) {
  const { width, height } = SHEET
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const context = canvas.getContext('2d', { willReadFrequently: true })
  drawLabels(context, labels)
  const { data } = context.getImageData(0, 0, width, height)
  // The first row of a data texture is at the bottom.
  const ink = new Uint8Array(width * height)
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) ink[(height - 1 - y) * width + x] = data[(y * width + x) * 4 + 3]
  const texture = new THREE.DataTexture(ink, width, height, THREE.RedFormat)
  Object.assign(texture, { magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy, needsUpdate: true })
  return texture
}

export async function createMaterials(field, anisotropy, labels, wallTexture) {
  const files = ['snow_c.jpg', 'snow_n.avif', 'cobble_c.jpg', 'cobble_n.avif', 'cobble_h.jpg', 'asphalt.jpg', 'slab.jpg', 'roof_c.avif', 'roof_n.avif', 'wood_c.avif', 'wood_n.avif', 'shop_fronts.avif', 'shop_rooms.avif']
  const names = files.map((f) => f.split('.')[0])
  const [walls, ...loaded] = await Promise.all([loadWalls(anisotropy, wallTexture), ...files.map((f, i) => texture(f, /^(cobble|roof|wood)_c$|^shop_/.test(names[i]), anisotropy, FORMATS[names[i]]))])
  const tex = Object.fromEntries(names.map((n, i) => [n, { value: loaded[i] }]))
  tex.cobble = { value: withHeight(tex.cobble_c.value, tex.cobble_h.value) }
  const standard = (options) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, ...options })
  const use = (...list) => Object.fromEntries(list.map((n) => [n, tex[n]]))
  const samplers = (...list) => list.map((n) => `uniform sampler2D ${n};`).join('\n') + NORMAL_FROM_MAP

  const varyUv = { vertexPars: 'varying vec2 vM;', vertex: 'vM = uv;' }

  walls.pars = NORMAL_FROM_MAP + walls.pars
  const plaster = lit(standard(), field, { ...WALL, uniforms: walls.uniforms, pars: walls.pars + WALL.pars })

  const roof = lit(standard({ roughness: 0.8 }), field, {
    vertexPars: 'attribute vec2 surf;\nvarying vec2 vM;\nvarying vec2 vSurf;',
    vertex: 'vM = uv; vSurf = surf;',
    uniforms: use('roof_c', 'roof_n', 'snow_n'),
    pars: `varying vec2 vM;\nvarying vec2 vSurf;\n${samplers('roof_c', 'roof_n', 'snow_n')}`,
    surface: /* glsl */ `
      int kind = int( vSurf.x );
      float seed = fract( vSurf.x );
      vec3 up = inverseTransformDirection( normal, viewMatrix );
      // Distance along the eaves, so that joints of tin run down the slope on every roof.
      vec2 down = normalize( up.xz + 1e-4 );
      vec2 slope = vec2( dot( vWPos.xz, vec2( - down.y, down.x ) ), dot( vWPos.xz, down ) );
      float drift = fbm( vWPos.xz * 0.35 ) + 0.35 * vnoise( vM * vec2( 3.0, 0.7 ) );
      float cover = smoothstep( 0.34, 0.5, drift );
      vec3 bareN = normal;
      if ( kind == 0 ) {
        diffuseColor.rgb *= 0.5 + 1.4 * dot( texture2D( roof_c, vM * 0.42 ).rgb, vec3( 0.333 ) );
        bareN = bump( normal, reliefOf( texture2D( roof_n, vM * 0.42 ).xy ), vM, 1.0 );
      } else {
        vec2 sheet = slope / ( kind == 2 ? vec2( 1.1, 0.85 ) : vec2( 0.62, 1.9 ) );
        float px = fwidth( sheet.x );
        float side = abs( fract( sheet.x ) - 0.5 );
        float seam = smoothstep( 0.47 - px, 0.485, side ) * ( 1.0 - smoothstep( 0.12, 0.45, px ) );
        diffuseColor.rgb *= mix( 0.75, 1.15, hash21( floor( sheet ) + seed * 9.0 ) ) * ( 0.8 + 0.4 * fbm( slope * 0.8 ) );
        diffuseColor.rgb *= 1.0 - seam * 0.45;
        roughnessFactor = kind == 2 ? 0.9 : 0.5;
        if ( kind == 3 ) drift -= 0.2;
        if ( kind == 3 ) cover = smoothstep( 0.34, 0.5, drift );
        // Thin snow stays beside the raised joints.
        cover = max( cover, smoothstep( 0.4, 0.47, side ) * smoothstep( 0.26, 0.36, drift ) * 0.7 );
      }
      vec3 snowN = bump( normal, reliefOf( texture2D( snow_n, vM * 0.3 ).xy ), vM, 0.5 );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.78, 0.82, 0.9 ), cover );
      roughnessFactor = mix( roughnessFactor, 0.85, cover );
      normal = normalize( mix( bareN, snowN, cover ) );
    `,
  })

  const snow = lit(standard({ roughness: 0.85 }), field, {
    uniforms: use('snow_n'),
    pars: samplers('snow_n'),
    surface: 'normal = bump( normal, reliefOf( texture2D( snow_n, vWPos.xz * 0.45 ).xy ), vWPos.xz, 0.8 );',
    // Distant tiles draw lamp glass with this material. Its colours are brighter than white.
    emissive: 'totalEmissiveRadiance += max( vColor.rgb - 1.0, 0.0 );\ndiffuseColor.rgb = min( diffuseColor.rgb, 1.0 );',
  })

  const wood = lit(standard({ roughness: 0.75 }), field, {
    ...varyUv,
    uniforms: use('wood_c', 'wood_n'),
    pars: `varying vec2 vM;\n${samplers('wood_c', 'wood_n')}`,
    surface: /* glsl */ `
      diffuseColor.rgb *= texture2D( wood_c, vM.yx * 0.7 ).rgb * 2.4;
      normal = bump( normal, reliefOf( texture2D( wood_n, vM.yx * 0.7 ).xy ), vM.yx, 0.9 );
    `,
  })

  const paint = lit(standard({ roughness: 0.55 }), field, {
    ...varyUv,
    uniforms: { labels: { value: labelSheet(labels, anisotropy) } },
    pars: 'varying vec2 vM;\nuniform sampler2D labels;',
    surface: /* glsl */ `
      float ink = texture2D( labels, vM - vec2( 0.0, ${TEXT_V}.0 ) ).r;
      vec3 letters = dot( diffuseColor.rgb, vec3( 0.333 ) ) > ${BRIGHT} ? vec3( 0.025, 0.02, 0.018 ) : vec3( 0.83, 0.78, 0.66 );
      if ( vM.y > ${TEXT_V - 1}.5 ) diffuseColor.rgb = mix( diffuseColor.rgb, letters, ink );
      else diffuseColor.rgb *= 0.86 + 0.28 * fbm( vec2( vM.x * 3.0, vM.y * 1.3 ) );
    `,
  })
  const metal = lit(standard({ roughness: 0.42, metalness: 0.75 }), field)
  const fabric = lit(standard({ roughness: 0.95, side: THREE.DoubleSide }), field)
  const glow = new THREE.MeshBasicMaterial({ vertexColors: true })

  const materials = { tex, samplers, walls, plaster, roof, snow, wood, paint, metal, fabric, glow, window: windowMaterial(field, tex), pane: paneMaterial(field), bulbs: createBulbMaterial() }
  return { ...materials, water: createWaterMaterial(field, materials), brick: createBrickMaterial(field, materials), printed: createPrintedGlass(field), hedge: createHedgeMaterial(field, anisotropy) }
}

/** Clear glass for pavilions and lanterns. */
const paneMaterial = (field) => lit(new THREE.MeshStandardMaterial({
  color: '#9fb4c4', roughness: 0.06, metalness: 0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, envMapIntensity: 2.5,
}), field)
