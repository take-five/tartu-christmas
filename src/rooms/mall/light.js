import * as THREE from 'three'
import { FIELD_PARS } from '../../light/LightField.js'
import { inSteps } from '../../render/loading.js'
import { boxInRoom, placedLamps } from '../material.js'
import { skylightOf } from './storeys.js'

/** Metres between two points of the grid along the wall, up and into the house. A very large hall can have its own `cell`. */
const CELL = [1.4, 1.3, 1.4]
/** A lamp hangs below a ceiling and gives no light to the floor above it, which starts this many metres higher. */
const ABOVE = 0.7

/** The light of all lamps { x, y, z, reach, colour } at one place, as the shader of a small room adds it: the colour, and a direction that is shorter where the light comes from all sides. */
export function lightAt(lamps, [x, y, z]) {
  const [colour, dir] = [[0, 0, 0], [0, 0, 0]]
  let sum = 1e-5
  for (const lamp of lamps) {
    if (y > lamp.y + ABOVE) continue
    const to = [lamp.x - x, lamp.y - y, lamp.z - z]
    const d2 = to[0] ** 2 + to[1] ** 2 + to[2] ** 2
    const fade = 1 - d2 / lamp.reach ** 2
    if (fade <= 0) continue
    const a = fade ** 2 / (d2 + 0.8)
    const w = (0.3 * lamp.colour[0] + 0.6 * lamp.colour[1] + 0.1 * lamp.colour[2]) * a
    const k = w / Math.sqrt(d2 + 1e-4)
    for (let i = 0; i < 3; i++) {
      colour[i] += lamp.colour[i] * a
      dir[i] += to[i] * k
    }
    sum += w
  }
  return [colour, dir.map((v) => v / sum)]
}

const PARS = /* glsl */ `
  ${FIELD_PARS.replace('FieldLight fieldAt(', 'FieldLight cityAt(')}
  uniform highp sampler3D hallColour, hallDir;
  /** The left end of the front wall and the direction along it, and the hall in that frame: from, to. */
  uniform vec4 roomFrame, roomBox;
  /** A little below the first floor, the ceiling of that floor in the third number, and the time in seconds. */
  uniform vec4 hallHeights;
  /** The lowest point of the grid and its height. */
  uniform vec2 hallGrid;
  /** Metres from one floor to the next. */
  uniform float hallStorey;
  /** The large opening in the ceiling: from, to. It is empty for a roof that is turned. */
  uniform vec4 hallOpening;
  vec2 hallPlace( vec3 p ) {
    vec2 off = p.xz - roomFrame.xy;
    return vec2( dot( off, roomFrame.zw ), dot( off, vec2( roomFrame.w, - roomFrame.z ) ) );
  }
  FieldLight fieldAt( vec3 p ) {
    vec2 at = hallPlace( p );
    if ( any( lessThan( at, roomBox.xy ) ) || any( greaterThan( at, roomBox.zw ) ) ) return cityAt( p );
    vec2 share = ( at - roomBox.xy ) / ( roomBox.zw - roomBox.xy );
    vec3 cell = vec3( share.x, ( p.y - hallGrid.x ) / hallGrid.y, share.y );
    return FieldLight( textureLod( hallColour, cell, 0.0 ).rgb, textureLod( hallDir, cell, 0.0 ).xyz );
  }
`

const half = THREE.DataUtils.toHalfFloat

/**
 * The light of a hall with more lamps than a shader can add one by one. It is computed once for a grid of points, so
 * a lamp costs nothing in a picture. It has the same form as roomField().
 */
export async function hallField(field, room, floor) {
  const box = boxInRoom(room)
  const low = floor + room.lowest - 0.2
  const extent = [box.z - box.x, room.hall.top - room.lowest + 0.4, box.w - box.y]
  const [nu, ny, nv] = extent.map((size, i) => Math.ceil(size / (room.hall.cell ?? CELL)[i]))
  const lamps = placedLamps(room, floor).map((lamp) => ({ ...lamp, v: room.frame.local(lamp.x, lamp.z)[1] }))
  const [colour, dir] = [0, 1].map(() => new Uint16Array(nu * ny * nv * 4))
  function* fill() {
    for (let v = 0, i = 0; v < nv; v++) {
      const far = box.y + ((v + 0.5) / nv) * extent[2]
      const near = lamps.filter((lamp) => Math.abs(lamp.v - far) < lamp.reach)
      for (let y = 0; y < ny; y++, yield) for (let u = 0; u < nu; u++, i += 4) {
        const [x, z] = room.frame.at(box.x + ((u + 0.5) / nu) * extent[0], far)
        const [c, d] = lightAt(near, [x, low + ((y + 0.5) / ny) * extent[1], z])
        for (let n = 0; n < 3; n++) [colour[i + n], dir[i + n]] = [half(c[n]), half(d[n])]
      }
    }
  }
  await inSteps(fill())
  const texture = (data) => Object.assign(new THREE.Data3DTexture(data, nu, ny, nv), { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, needsUpdate: true })
  const roof = skylightOf(room.hall)
  const uniforms = {
    ...field.uniforms,
    hallColour: { value: texture(colour) }, hallDir: { value: texture(dir) },
    roomFrame: { value: new THREE.Vector4(...room.frame.origin, ...room.frame.right) },
    roomBox: { value: box },
    hallHeights: { value: new THREE.Vector4(floor - 0.2, 0, floor + room.height, 0) },
    hallGrid: { value: new THREE.Vector2(low, extent[1]) },
    hallStorey: { value: room.hall.storeys.find(({ y }) => y > 0).y },
    hallOpening: { value: new THREE.Vector4(...(roof && !roof.turn ? roof.at : [0, 0, 0, 0])) },
  }
  return Object.assign(Object.create(field), { uniforms, pars: PARS })
}
