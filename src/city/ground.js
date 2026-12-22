import * as THREE from 'three'
import { lit } from '../light/LightField.js'
import { FOUNTAIN, PAVILIONS, STALLS, TREE, place } from '../square/layout.js'

const [X0, Z0, SPAN, PX] = [-150, -170, 340, 2048]

/**
 * Top-down map of the area around the square.
 * Red: how far feet and ploughs have worn the snow. Green: contact shadow.
 */
function wearMap(buildings, roads) {
  const canvas = Object.assign(document.createElement('canvas'), { width: PX, height: PX })
  const c = canvas.getContext('2d')
  const k = PX / SPAN
  const px = ([x, z]) => [(x - X0) * k, (z - Z0) * k]
  const path = (points) => points.forEach((p, i) => (i ? c.lineTo(...px(p)) : c.moveTo(...px(p))))
  c.fillStyle = '#000'
  c.fillRect(0, 0, PX, PX)
  c.globalCompositeOperation = 'lighter'
  c.lineCap = c.lineJoin = 'round'
  const stroke = (points, width, colour, blur) => {
    c.filter = `blur(${blur * k}px)`
    c.strokeStyle = colour
    c.lineWidth = width * k
    c.beginPath()
    path(points)
    c.stroke()
  }
  const width = { secondary: 9, residential: 5, living_street: 4.5, pedestrian: 3.5, service: 3, footway: 1.4, cycleway: 2 }
  for (const r of roads) if (width[r.kind]) stroke(r.line, width[r.kind], r.kind === 'secondary' ? 'rgb(170,0,0)' : 'rgb(80,0,0)', 0.7)
  // Where people walk on the square.
  const walk = (points, w, level) => stroke(points.map(([u, v]) => place(u, v)), w, `rgb(${level},0,0)`, 1.1)
  walk([[44, -0.4], [84, -0.4]], 5, 95)
  walk([[-32, 0], [-28, -13], [0, -13], [18, -9], [40, -1], [84, -0.5], [120, -1]], 3, 80)
  walk([[-28, 13], [0, 13.5], [18, 9], [34, 2]], 3, 70)
  walk([[-34, -16], [30, -15.5], [110, -11]], 2.5, 60)
  walk([[4, 0], [18, 0]], 4, 60)

  const shade = (draw, blur, level) => {
    c.filter = `blur(${blur * k}px)`
    c.fillStyle = `rgb(0,${level},0)`
    c.beginPath()
    draw()
    c.fill()
  }
  const disc = (u, v, r) => {
    const [x, y] = px(place(u, v))
    c.moveTo(x + r * k, y)
    c.arc(x, y, r * k, 0, Math.PI * 2)
  }
  for (const b of buildings) shade(() => path(b.ring), 0.9, 200)
  shade(() => disc(TREE.u, TREE.v, TREE.radius), 1.2, 210)
  shade(() => disc(FOUNTAIN.u, FOUNTAIN.v, FOUNTAIN.radius), 0.5, 190)
  shade(() => STALLS.forEach((s) => disc(s.u, s.v, 1.7)), 0.5, 170)
  shade(() => PAVILIONS.forEach((p) => disc(p.u, p.v, 2)), 0.5, 90)
  const texture = new THREE.CanvasTexture(canvas)
  texture.flipY = false
  texture.anisotropy = 8
  return texture
}

export function createGround(field, materials, buildings, roads) {
  const { tex, samplers } = materials
  const material = lit(new THREE.MeshStandardMaterial({ roughness: 0.9 }), field, {
    uniforms: { wear: { value: wearMap(buildings, roads) }, snow_c: tex.snow_c, snow_n: tex.snow_n, cobble_c: tex.cobble_c, cobble_n: tex.cobble_n, cobble_h: tex.cobble_h },
    pars: `uniform sampler2D wear;\n${samplers('snow_c', 'snow_n', 'cobble_c', 'cobble_n', 'cobble_h')}`,
    surface: /* glsl */ `
      vec2 p = vWPos.xz;
      vec4 map = texture2D( wear, ( p - vec2( ${X0}.0, ${Z0}.0 ) ) / ${SPAN}.0 );
      float broad = fbm( p * 0.16 );
      float fine = fbm( p * 1.3 );
      float worn = clamp( map.r * 1.5 + ( broad - 0.5 ) * 0.7 + ( fine - 0.5 ) * 0.5, 0.0, 1.0 );
      float stone = texture2D( cobble_h, p * 0.36 ).r;
      // Snow stays in the joints and goes first from the top of each stone.
      float cover = smoothstep( 0.0, 0.3, ( 1.0 - worn ) * 1.25 - stone * 0.62 + 0.05 );
      vec3 snowC = mix( vec3( 0.68, 0.74, 0.84 ), vec3( 0.86, 0.89, 0.95 ), fine ) * mix( 0.9, 1.05, texture2D( snow_c, p * 0.23 ).r );
      snowC *= mix( vec3( 1.0 ), vec3( 0.62, 0.58, 0.54 ), smoothstep( 0.25, 0.85, worn ) );
      vec3 stoneC = texture2D( cobble_c, p * 0.36 ).rgb * 0.62;
      diffuseColor.rgb = mix( stoneC, snowC, cover );
      roughnessFactor = mix( 0.42 + 0.3 * fine, 0.86, cover );
      vec3 snowN = bump( normal, texture2D( snow_n, p * 0.31 ).xyz, p, 0.95 );
      // Trampled snow: overlapping footprints as a second, coarser relief.
      snowN = bump( snowN, texture2D( snow_n, p.yx * 0.83 + 0.4 ).xyz, p.yx, 0.7 * smoothstep( 0.05, 0.5, worn ) );
      vec3 stoneN = bump( normal, texture2D( cobble_n, p * 0.36 ).xyz, p, 1.0 );
      normal = normalize( mix( stoneN, snowN, cover ) );
      occlusion = 1.0 - map.g * 0.75;
    `,
    emissive: /* glsl */ `
      // Single ice crystals catch the light as the viewer moves.
      vec2 cell = floor( vWPos.xz * 55.0 );
      vec3 toEye = normalize( cameraPosition - vWPos );
      float spark = pow( clamp( sin( hash21( cell ) * 400.0 + dot( toEye, vec3( 37.0, 11.0, 29.0 ) ) * 6.0 ), 0.0, 1.0 ), 60.0 ) * step( 0.93, hash21( cell + 7.0 ) );
      float reach = exp( - length( cameraPosition - vWPos ) * 0.22 );
      totalEmissiveRadiance += spark * reach * cover * texture( lfColor, ( vWPos + vec3( 0.0, 1.0, 0.0 ) - lfMin ) / lfSize ).rgb * 0.5;
    `,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), material)
  mesh.receiveShadow = true
  return mesh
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
