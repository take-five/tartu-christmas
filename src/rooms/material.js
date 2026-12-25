import * as THREE from 'three'
import { FIELD_PARS, lit } from '../light/LightField.js'
import { BAKED, PIECES } from './baked.js'
import { COVER } from './covers.js'
import { DOWNWARD, LAMP, lampHeight } from './lamps.js'

/** The most lamps in one room, because the shader of the room adds them one by one. */
export const MOST_LAMPS = 8
/** The room keeps its light up to this far beyond its walls, in metres. The outer side of the closed door is beyond that. */
const BESIDE = 0.3

const PARS = /* glsl */ `
  ${FIELD_PARS.replace('FieldLight fieldAt(', 'FieldLight cityAt(')}
  /** The place and the reach of each lamp. The reach of a lamp that shines down is negative. */
  uniform vec4 roomLamps[${MOST_LAMPS}];
  uniform vec3 roomColours[${MOST_LAMPS}];
  /** The left end of the front wall and the direction along it, and the room in that frame: from, to. */
  uniform vec4 roomFrame, roomBox;
  FieldLight fieldAt( vec3 p ) {
    vec2 off = p.xz - roomFrame.xy;
    vec2 at = vec2( dot( off, roomFrame.zw ), dot( off, vec2( roomFrame.w, - roomFrame.z ) ) );
    if ( any( lessThan( at, roomBox.xy ) ) || any( greaterThan( at, roomBox.zw ) ) ) return cityAt( p );
    FieldLight here = FieldLight( vec3( 0.0 ), vec3( 0.0 ) );
    float sum = 1e-5;
    for ( int i = 0; i < ${MOST_LAMPS}; i ++ ) {
      vec3 to = roomLamps[ i ].xyz - p;
      float d2 = dot( to, to );
      float fade = max( 0.0, 1.0 - d2 / ( roomLamps[ i ].w * roomLamps[ i ].w ) );
      float a = fade * fade / ( d2 + 0.8 );
      // A lamp with a shade lights mostly what is below it. The rest is the light that the room throws back.
      if ( roomLamps[ i ].w < 0.0 ) a *= mix( 0.22, 1.0, smoothstep( 0.35, 0.85, to.y / sqrt( d2 + 1e-4 ) ) );
      float w = dot( roomColours[ i ], vec3( 0.3, 0.6, 0.1 ) ) * a;
      here.color += roomColours[ i ] * a;
      here.dir += to * w / sqrt( d2 + 1e-4 );
      sum += w;
    }
    here.dir /= sum;
    return here;
  }
`

/**
 * The light of the lamps of one room in place of the field of the city. The field has no walls, so lamps in it would also
 * light the street. A material made with this field works in the room, and beyond its walls it has the light of the city.
 */
export function roomField(field, room, floor, light = null) {
  const placed = placedLamps(room, floor)
  if (placed.length > MOST_LAMPS) throw new Error(`The room ${room.name} has more than ${MOST_LAMPS} lamps`)
  const all = Array.from({ length: MOST_LAMPS }, (_, i) => placed[i] ?? { x: 0, y: 0, z: 0, reach: LAMP.reach, colour: [0, 0, 0] })
  const uniforms = {
    ...field.uniforms,
    roomLamps: { value: all.map(({ x, y, z, reach, isDown }) => new THREE.Vector4(x, y, z, isDown ? -reach : reach)) },
    roomColours: { value: all.map(({ colour }) => new THREE.Vector3(...colour)) },
    roomFrame: { value: new THREE.Vector4(...room.frame.origin, ...room.frame.right) },
    roomBox: { value: boxInRoom(room) },
    roomLight: { value: light?.texture ?? null },
    roomPieces: { value: null },
  }
  return Object.assign(Object.create(field), { uniforms, pars: PARS })
}

/** The lamps on the map as { x, y, z, reach, colour, isDown }, with their power in the colour. */
export const placedLamps = (room, floor) => room.lamps.map((lamp) => {
  const { at, power, reach, colour, shade } = { ...LAMP, ...lamp }
  const [x, z] = room.frame.at(...at)
  return { x, y: floor + lampHeight(room, lamp) - 0.1, z, reach, colour: new THREE.Color(colour).toArray().map((v) => v * power), isDown: DOWNWARD.has(shade) }
})

/** The part of the frame of the room that has its light: from, to. */
export function boxInRoom({ plan }) {
  const [low, high] = [Math.min, Math.max].map((most) => [0, 1].map((k) => most(...plan.map((p) => p[k]))))
  return new THREE.Vector4(low[0] - BESIDE, low[1] - BESIDE, high[0] + BESIDE, high[1] + BESIDE)
}

/** The surface of everything in a room but the glass. All rooms share its shader. */
export const roomMaterial = (field) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), field, {
  vertexPars: `attribute vec2 surf;\nattribute vec4 light;\n${PIECES}\nvarying vec2 vM;\nvarying vec2 vSurf;\nvarying vec4 vLight;`,
  vertex: 'vM = uv; vSurf = surf; vLight = lightOfCorner();',
  pars: `varying vec2 vM;\nvarying vec2 vSurf;\nvarying vec4 vLight;\n${BAKED}`,
  baked: 'bakedAt( vLight )',
  surface: /* glsl */ `
    int cover = int( vSurf.x + 0.5 );
    // The computed light has these shadows already.
    if ( vLight.w > 0.75 ) diffuseColor.rgb *= 1.0 - vSurf.y;
    if ( cover == ${COVER.boards} ) {
      vec2 board = vec2( vM.x / 0.14, vM.y / 2.1 );
      board.y += hash21( vec2( floor( board.x ), 3.0 ) );
      vec2 edge = abs( fract( board ) - 0.5 );
      float seam = max( smoothstep( 0.47, 0.49, edge.x ), smoothstep( 0.497, 0.499, edge.y ) ) * ( 1.0 - smoothstep( 0.1, 0.5, fwidth( board.x ) ) );
      diffuseColor.rgb *= ( 0.75 + 0.4 * hash21( floor( board ) ) ) * ( 0.8 + 0.4 * fbm( vM * vec2( 38.0, 2.5 ) ) ) * ( 1.0 - 0.6 * seam );
      roughnessFactor = 0.55;
    } else if ( cover == ${COVER.tiles} ) {
      vec2 tile = vM / 0.3;
      vec2 edge = abs( fract( tile ) - 0.5 );
      float seam = smoothstep( 0.475, 0.49, max( edge.x, edge.y ) ) * ( 1.0 - smoothstep( 0.1, 0.5, fwidth( tile.x ) ) );
      diffuseColor.rgb *= ( 0.9 + 0.2 * hash21( floor( tile ) ) ) * ( 1.0 - 0.45 * seam );
      roughnessFactor = 0.4;
    } else if ( cover == ${COVER.stone} ) {
      // Dark slabs of 40 by 60 cm, each row half a slab further, with pale joints.
      vec2 slab = vM / vec2( 0.4, 0.6 );
      slab.y += 0.5 * mod( floor( slab.x ), 2.0 );
      vec2 edge = ( 0.5 - abs( fract( slab ) - 0.5 ) ) * vec2( 0.4, 0.6 );
      float seam = ( 1.0 - smoothstep( 0.002, 0.005, min( edge.x, edge.y ) ) ) * ( 1.0 - smoothstep( 0.004, 0.02, fwidth( vM.x ) + fwidth( vM.y ) ) );
      diffuseColor.rgb *= ( 0.85 + 0.3 * hash21( floor( slab ) ) ) * ( 0.7 + 0.6 * fbm( vM * 5.0 + 7.0 * floor( slab ) ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.2, 0.19, 0.18 ), 0.75 * seam );
      roughnessFactor = 0.38;
    } else if ( cover == ${COVER.herringbone} ) {
      // Blocks of 7 by 42 cm. Each one lies across the end of the next.
      vec2 place = mat2( 0.7071, 0.7071, -0.7071, 0.7071 ) * vM / 0.07;
      vec2 cell = floor( place );
      float turn = mod( cell.x - cell.y, 12.0 );
      bool lies = turn < 6.0;
      vec2 first = lies ? vec2( cell.x - turn, cell.y ) : vec2( cell.x, cell.y - 11.0 + turn );
      vec2 on = lies ? place - first : ( place - first ).yx;
      vec2 edge = min( on, vec2( 6.0, 1.0 ) - on );
      float seam = ( 1.0 - smoothstep( 0.02, 0.06, min( edge.x, edge.y ) ) ) * ( 1.0 - smoothstep( 0.1, 0.5, fwidth( place.x ) ) );
      diffuseColor.rgb *= ( 0.72 + 0.5 * hash21( first ) ) * ( 0.8 + 0.4 * fbm( on * vec2( 0.25, 2.7 ) + first ) ) * ( 1.0 - 0.6 * seam );
      roughnessFactor = 0.5;
    } else if ( cover == ${COVER.plaster} ) {
      // Old plaster is not one colour, and not quite flat.
      diffuseColor.rgb *= 0.86 + 0.24 * fbm( vM * 1.3 ) + 0.05 * vnoise( vM * 23.0 );
    } else if ( cover == ${COVER.brick} ) {
      vec2 brick = vM / vec2( 0.08, 0.27 );
      brick.y += 0.5 * mod( floor( brick.x ), 2.0 );
      vec2 edge = abs( fract( brick ) - 0.5 );
      float mortar = max( smoothstep( 0.4, 0.46, edge.x ), smoothstep( 0.47, 0.485, edge.y ) ) * ( 1.0 - smoothstep( 0.2, 0.7, fwidth( brick.x ) ) );
      diffuseColor.rgb *= ( 0.7 + 0.6 * hash21( floor( brick ) + 5.0 ) ) * ( 0.8 + 0.4 * vnoise( vM * 60.0 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.33, 0.27, 0.21 ), 0.7 * mortar );
    } else if ( cover == ${COVER.wood} ) {
      // The grain goes along the second direction.
      diffuseColor.rgb *= 0.7 + 0.6 * fbm( vM * vec2( 85.0, 5.0 ) );
      roughnessFactor = 0.5;
    } else if ( cover == ${COVER.crust} ) {
      diffuseColor.rgb *= 0.78 + 0.44 * fbm( vM * 240.0 );
      roughnessFactor = 0.6;
    } else if ( cover == ${COVER.paper} ) {
      // A lamp shines through the cloth.
      totalEmissiveRadiance += vColor.rgb * ( 0.7 + 0.1 * vnoise( vM * 900.0 ) );
      diffuseColor.rgb *= 0.2;
    }
  `,
  // As in the snow of distant tiles, a colour above 1 is light.
  emissive: /* glsl */ `
    totalEmissiveRadiance += max( vColor.rgb - 1.0, 0.0 );
    diffuseColor.rgb = min( diffuseColor.rgb, 1.0 );
    // Black paint and cloth throw back about 3 % of the light. With less, their form is not visible in the soft light.
    if ( vLight.w < 0.75 ) diffuseColor.rgb *= max( 1.0, 0.03 / max( 0.001, max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ) ) );
  `,
})
