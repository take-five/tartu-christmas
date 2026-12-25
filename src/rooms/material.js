import * as THREE from 'three'
import { FIELD_PARS, lit } from '../light/LightField.js'
import { COVER, lampHeight } from './shell.js'

/** The most lamps in one room, because the shader of the room adds them one by one. */
export const MOST_LAMPS = 8
const [POWER, REACH, COLOUR] = [7, 9, '#ffc988']
/** The room keeps its light up to this far beyond its walls, in metres. The outer side of the closed door is beyond that. */
const BESIDE = 0.3

const PARS = /* glsl */ `
  ${FIELD_PARS.replace('FieldLight fieldAt(', 'FieldLight cityAt(')}
  /** The place and the reach of each lamp. */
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
export function roomField(field, room, floor) {
  const placed = placedLamps(room, floor)
  if (placed.length > MOST_LAMPS) throw new Error(`The room ${room.name} has more than ${MOST_LAMPS} lamps`)
  const all = Array.from({ length: MOST_LAMPS }, (_, i) => placed[i] ?? { x: 0, y: 0, z: 0, reach: REACH, colour: [0, 0, 0] })
  const uniforms = {
    ...field.uniforms,
    roomLamps: { value: all.map(({ x, y, z, reach }) => new THREE.Vector4(x, y, z, reach)) },
    roomColours: { value: all.map(({ colour }) => new THREE.Vector3(...colour)) },
    roomFrame: { value: new THREE.Vector4(...room.frame.origin, ...room.frame.right) },
    roomBox: { value: boxInRoom(room) },
  }
  return Object.assign(Object.create(field), { uniforms, pars: PARS })
}

/** The lamps on the map as { x, y, z, reach, colour }, with their power in the colour. */
export const placedLamps = (room, floor) => room.lamps.map((lamp) => {
  const { at, power = POWER, reach = REACH, colour = COLOUR } = lamp
  const [x, z] = room.frame.at(...at)
  return { x, y: floor + lampHeight(room, lamp) - 0.1, z, reach, colour: new THREE.Color(colour).toArray().map((v) => v * power) }
})

/** The part of the frame of the room that has its light: from, to. */
export function boxInRoom({ plan }) {
  const [low, high] = [Math.min, Math.max].map((most) => [0, 1].map((k) => most(...plan.map((p) => p[k]))))
  return new THREE.Vector4(low[0] - BESIDE, low[1] - BESIDE, high[0] + BESIDE, high[1] + BESIDE)
}

/** The surface of everything in a room but the glass. All rooms share its shader. */
export const roomMaterial = (field) => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), field, {
  vertexPars: 'attribute vec2 surf;\nvarying vec2 vM;\nvarying float vCover;',
  vertex: 'vM = uv; vCover = surf.x;',
  pars: 'varying vec2 vM;\nvarying float vCover;',
  surface: /* glsl */ `
    int cover = int( vCover + 0.5 );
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
    }
  `,
  // As in the snow of distant tiles, a colour above 1 is light.
  emissive: 'totalEmissiveRadiance += max( vColor.rgb - 1.0, 0.0 );\ndiffuseColor.rgb = min( diffuseColor.rgb, 1.0 );',
})
