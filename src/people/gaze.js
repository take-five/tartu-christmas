import * as THREE from 'three'

// The recordings turn the head only a little, and always in the same way. The shader turns it more, by `live` of each person: the three angles of
// the head, and one number for the stoop of the back and the eyes. `person.gaze` has these values, see attention.js.

/** The bones of all files have this order. The bones from Spine1 on are the upper body. The head has two more bones for the lips. */
export const BONES = { spine: 10, neck: 12, head: 13, lip: 15 }
/** The share of a turn of the head that the neck makes. */
const NECK = 0.45
/** Eyes are this far from the middle of the face, and an eye that is open is this large, for somebody with eyes at 1.65 m. In metres. */
const [EYE, WIDE, HIGH] = [0.032, 0.019, 0.0095]

/** The point around which the head turns, between the joints of the neck and of the head. */
export function pivotOf({ names, rest }) {
  const [neck, head] = ['Neck', 'Head'].map((name) => rest[names.indexOf(name)]).map((m) => m && new THREE.Vector3().setFromMatrixPosition(m))
  return head ? neck.lerp(head, 0.5) : new THREE.Vector3(0, 1.5, 0)
}

/** The place in the picture of the face that shows the skin below an eye. `matrix` moves the mesh to the skeleton. */
export function lidOf({ position, uv, _part: part }, matrix, eye) {
  const size = eye / 1.65
  const at = new THREE.Vector3()
  let [best, least] = [0, Infinity]
  for (let i = 0; i < position.count; i++) {
    // Part 0 is skin.
    if (part?.getX(i)) continue
    at.fromBufferAttribute(position, i).applyMatrix4(matrix)
    const away = at.z > 0 ? Math.hypot(Math.abs(at.x) - EYE * size, at.y - eye + 3.2 * HIGH * size) : Infinity
    if (away < least) [best, least] = [i, away]
  }
  return new THREE.Vector2(uv.getX(best), uv.getY(best))
}

const turned = new THREE.Matrix4()
const back = new THREE.Matrix4()
const angles = new THREE.Euler(0, 0, 0, 'YXZ')
const SHARES = { Neck: NECK, Head: 1, LUpperlip: 1, RUpperlip: 1 }

/** Adds the turn of the head to the matrix of a bone, for things that a person wears. The shader does the same with the head itself. */
export function withGaze({ gaze, character }, name, matrix) {
  const share = SHARES[name]
  if (!share || !gaze) return matrix
  const { x, y, z } = character.skeleton.pivot
  const { turn } = gaze
  turned.makeRotationFromEuler(angles.set(turn.x * share, turn.y * share, turn.z * share)).setPosition(x, y, z)
  return matrix.multiply(turned).multiply(back.makeTranslation(-x, -y, -z))
}

/** The whole part of the last number is how far the eyes are closed, in steps of a tenth. The rest is the stoop, which is much smaller than 0.5. */
export const packGaze = (gaze) => (gaze ? [gaze.turn.x, gaze.turn.y, gaze.turn.z, Math.round(gaze.blink * 10) + gaze.stoop] : [0, 0, 0, 0])

export const GAZE_PARS = /* glsl */ `
  attribute vec4 live;
  uniform vec3 neckPivot;
  flat varying float vBlink;
  float shareOf( float first, float last ) {
    vec4 isIn = step( vec4( first - 0.5 ), vec4( skinIndex ) ) * step( vec4( skinIndex ), vec4( last + 0.5 ) );
    return dot( isIn, skinWeight );
  }
  mat3 headTurn() {
    float share = shareOf( ${BONES.head}.0, ${BONES.lip}.0 ) + ${NECK} * shareOf( ${BONES.neck}.0, ${BONES.neck}.0 );
    if ( share == 0.0 ) return mat3( 1.0 );
    vec3 s = sin( live.xyz * share ), c = cos( live.xyz * share );
    return mat3( c.y, 0.0, - s.y,  0.0, 1.0, 0.0,  s.y, 0.0, c.y )
      * mat3( 1.0, 0.0, 0.0,  0.0, c.x, s.x,  0.0, - s.x, c.x )
      * mat3( c.z, s.z, 0.0,  - s.z, c.z, 0.0,  0.0, 0.0, 1.0 );
  }
  vec3 stooped( vec3 at ) {
    float up = max( 0.0, at.y - neckPivot.y * 0.7 );
    return at + vec3( 0.0, 0.0, ( live.w - floor( live.w + 0.5 ) ) * up * shareOf( ${BONES.spine}.0, 99.0 ) );
  }
`

export const BLINK_PARS = 'flat varying float vBlink;\nuniform vec2 lidAt;'
/** The upper lid comes down over the eye. Its colour is that of the skin below the eye. */
export const BLINK = /* glsl */ `
  if ( vBlink > 0.0 ) {
    float size = eyeHeight / 1.65;
    vec2 eye = vec2( abs( vRest.x ) - ${EYE} * size, vRest.y - eyeHeight ) / ( vec2( ${WIDE}, ${HIGH} ) * size );
    if ( dot( eye, eye ) < 1.0 && eye.y > 1.0 - 2.0 * vBlink && vRest.z > 0.0 ) diffuseColor.rgb = textureLod( map, lidAt, 3.0 ).rgb * ( eye.y < 1.25 - 2.0 * vBlink ? 0.6 : 0.97 );
  }
`
