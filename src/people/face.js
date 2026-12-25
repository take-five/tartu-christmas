import * as THREE from 'three'

// The files have one bone for the whole head, because face bones would make every pose larger. The heads still have an open mouth with teeth, and
// eyes of their own, so the shader moves them. `person.gaze.face` has the values, see expression.js.

/** Skin is part 0. Skin that moves with the jaw has a number from -1 to this one instead, so that no other number is needed for each point. */
const JAW = -15
export const kindOf = (part) => Math.max(0, part)
/** All lengths of a face are for eyes at this height, in metres. */
const ADULT = 1.612
/** The place of the mouth below the eyes, and of the joint of the jaw behind the lips. */
const [MOUTH, HINGE] = [0.0625, 0.105]
/** From the middle of the face to a pupil, and the most points of an eyeball. */
const [PUPIL, BALL] = [0.0303, 120]
/** From the middle of the mouth to its corners, where the lips become one. */
const CORNER = 0.02

const smooth = (from, to, v) => THREE.MathUtils.smoothstep(v, from, to)

/**
 * How far a point moves with the jaw, from 0 to 1. `side`, `up` and `front` are its distances from the middle of the closed lips in metres of an
 * adult, and `faces` is how far its normal looks up. The lips touch each other, and there only the normal tells the lower one from the upper one.
 * Below the seam the front of the lower lip looks straight ahead and not up.
 */
export function jawShare({ side, up, front, faces }) {
  if (front < -0.09 || up > 0.02 || up < -0.06) return 0
  const wide = smooth(0.016, 0.045, side)
  const half = 0.0015 + 0.0145 * wide
  const below = side < CORNER && Math.abs(up) < 0.003 ? Number(faces > (up < -0.0015 ? -0.1 : 0.15)) : 1 - smooth(-half, half, up)
  return below * smooth(-0.085, -0.045, front) * smooth(-0.06, -0.034, up)
}

/** The number for a point of the skin, see `JAW`. */
export const markOf = ({ mouth, size }, { x, y, z }, faces) => Math.round(JAW * jawShare({ side: Math.abs(x) / size, up: (y - mouth.y) / size, front: (z - mouth.z) / size, faces }))

/** Finds the lips and the eyes in the mesh of a person, and the parts of the picture that show the eyes and the inside of the mouth. `matrix` moves the mesh to the skeleton. The result is null for a head with one closed surface. */
export function measureFace({ index, attributes: { position, normal, uv, _part: part } }, matrix, eye) {
  const size = eye / ADULT
  const points = []
  const at = new THREE.Vector3()
  for (let i = 0; i < position.count; i++) {
    if (part?.getX(i)) continue
    at.fromBufferAttribute(position, i).applyMatrix4(matrix)
    if (Math.abs(at.y - eye) < 0.1 * size && Math.abs(at.x) < 0.06 * size) points.push({ i, x: at.x, y: at.y, z: at.z, faces: normal.getY(i) })
  }
  const mouth = lipsOf(points, eye, size)
  if (!mouth) return null
  const behind = points.filter(({ x, y, z }) => Math.abs(x) < 0.012 * size && Math.abs(y - mouth.y) < 0.014 * size && z < mouth.z - 0.012 * size && z > mouth.z - 0.055 * size)
  return { size, mouth, inside: behind.length ? partOf(behind.map(({ i }) => i), uv) : null, eyes: index && points.length ? eyesOf(points, index, uv, eye, size) : null }
}

/** The place where the two lips touch: two points in the middle of the face that look at each other. The foremost pair counts, because the teeth touch too. */
function lipsOf(points, eye, size) {
  const middle = points.filter(({ x, y }) => Math.abs(x) < 0.004 * size && Math.abs(y - eye + MOUTH * size) < 0.019 * size)
  const pairs = middle.filter(({ faces }) => faces < -0.4).flatMap((a) => middle.filter(({ faces }) => faces > 0.4).map((b) => ({ y: (a.y + b.y) / 2, z: (a.z + b.z) / 2, gap: Math.hypot(a.y - b.y, a.z - b.z) })))
    .filter(({ gap }) => gap < 0.004 * size)
  const foremost = Math.max(...pairs.map(({ z }) => z))
  const [seam] = pairs.filter(({ z }) => z > foremost - 0.004 * size).toSorted((p, q) => p.gap - q.gap)
  if (!seam) return null
  return { y: seam.y, z: Math.max(...middle.filter(({ y }) => Math.abs(y - seam.y) < 0.009 * size).map(({ z }) => z)) }
}

/** The part of the picture with these points: { middle, reach }, with `reach` from the middle to the edges. */
function partOf(points, uv) {
  const box = new THREE.Box2().setFromPoints(points.map((i) => new THREE.Vector2(uv.getX(i), uv.getY(i))))
  return { middle: box.getCenter(new THREE.Vector2()), reach: box.getSize(new THREE.Vector2()).multiplyScalar(0.5) }
}

function eyesOf(points, index, uv, eye, size) {
  const away = ({ x, y }) => Math.hypot(Math.abs(x) - PUPIL * size, y - eye)
  // The lids are near too, but only an eyeball is a mesh of its own with few points.
  for (const { i } of points.filter((p) => away(p) < 0.006 * size).toSorted((a, b) => away(a) - away(b))) {
    const ball = meshAround(i, index)
    if (ball.size <= BALL) return partOf([...ball], uv)
  }
  return null
}

/** The points of all triangles that hang together with one point, or more than `BALL` of them. */
function meshAround(start, index) {
  const found = new Set([start])
  for (let before = 0; before !== found.size && found.size <= BALL;) {
    before = found.size
    for (let k = 0; k < index.count; k += 3) {
      const corners = [index.getX(k), index.getX(k + 1), index.getX(k + 2)]
      if (corners.some((i) => found.has(i))) for (const i of corners) found.add(i)
    }
  }
  return found
}

/** The jaw turns by this angle when the mouth is wide open, in radians. People open it less when they talk. */
const OPEN = 0.085

export const FACE_PARS = /* glsl */ `
  attribute vec4 face;
  /** The height of the lips, their place in front of the skeleton, and the size of the head. */
  uniform vec3 mouthAt;
  flat varying vec2 vLook;
  vec3 moved( vec3 at ) {
    if ( part > 0.5 || face.zw == vec2( 0.0 ) ) return at;
    vec3 from = vec3( at.x, at.y - mouthAt.x, at.z - mouthAt.y ) / mouthAt.z;
    if ( from.z < -0.1 || abs( from.y ) > 0.07 ) return at;
    float turn = face.z * min( 0.0, part ) * ${(OPEN / JAW).toFixed(5)};
    vec3 by = vec3( 0.0, - turn * ( from.z + ${HINGE} ), turn * from.y );
    // A smile pulls the corners of the mouth out and up, and lifts the cheeks a little.
    vec2 corner = vec2( abs( from.x ) - 0.026, from.y ) / 0.012;
    vec2 cheek = vec2( abs( from.x ) - 0.034, from.y - 0.026 ) / 0.014;
    float front = face.w * smoothstep( -0.045, -0.02, from.z );
    by += front * exp( - dot( corner, corner ) ) * vec3( sign( from.x ) * 0.0025, 0.0042, -0.001 );
    by += front * exp( - dot( cheek, cheek ) ) * vec3( 0.0, 0.0012, 0.0016 );
    return at + by * mouthAt.z;
  }
`

/** The eyes turn in the picture of the head, and their edge stays in place. */
export const EYE_PARS = 'flat varying vec2 vLook;\nuniform vec4 eyesAt;\nuniform vec4 insideAt;\nbool isEye = false;\nbool isInside = false;'
export const LOOK = /* glsl */ `
  // On some heads the hair at the back uses the picture right beside the teeth and the eyes.
  bool isFront = vRest.z > mouthAt.y - 0.1 * mouthAt.z;
  vec2 inEye = ( at - eyesAt.xy ) / eyesAt.zw;
  isEye = isFront && max( abs( inEye.x ), abs( inEye.y ) ) < 1.0;
  vec2 inMouth = abs( at - insideAt.xy ) / insideAt.zw;
  isInside = isFront && max( inMouth.x, inMouth.y ) < 1.0;
  if ( isEye ) at -= vLook * eyesAt.zw * max( 0.0, 1.0 - dot( inEye, inEye ) );
`

const partAt = (part) => (part ? new THREE.Vector4(...part.middle, ...part.reach) : new THREE.Vector4(-9, -9, 1, 1))
/** Without a known face nothing moves. */
export const faceUniforms = (face) => ({
  mouthAt: { value: face ? new THREE.Vector3(face.mouth.y, face.mouth.z, face.size) : new THREE.Vector3(0, 0, 1) },
  eyesAt: { value: partAt(face?.eyes) },
  insideAt: { value: partAt(face?.inside) },
})
