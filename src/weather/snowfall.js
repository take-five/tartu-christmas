import * as THREE from 'three'
import { FIELD_PARS } from '../light/LightField.js'

const BOX = new THREE.Vector3(44, 22, 44)
/** The inside of a bus: from its rear to its front, and from side to side. As [x0, y0, x1, y1] in metres. */
const BUS = [-6.6, -1.45, 6, 1.45]

/** Light snow in a box that wraps around the camera. Flakes take their light from the light field. */
export function createSnowfall(field, count = 9000) {
  const seeds = new Float32Array(count * 3).map(() => Math.random())
  const extra = new Float32Array(count * 2).map(() => Math.random())
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(seeds, 3))
  geometry.setAttribute('extra', new THREE.BufferAttribute(extra, 2))
  const uniforms = { ...field.uniforms, time: { value: 0 }, viewHeight: { value: 1000 }, pixelRatio: { value: 1 }, box: { value: BOX }, shelter: { value: new THREE.Vector4() }, shelterBox: { value: new THREE.Vector4() }, shelterTop: { value: 0 } }
  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      precision highp sampler3D;
      attribute vec2 extra;
      uniform float time, viewHeight, pixelRatio;
      uniform vec3 box;
      // The bus of the player or a room near them: its place, its direction or 0, and its size from there. No flake falls inside it.
      uniform vec4 shelter, shelterBox;
      uniform float shelterTop;
      ${field.pars ?? FIELD_PARS}
      varying vec4 vColor;
      void main() {
        float fall = mix( 0.55, 1.05, extra.x );
        vec3 p = position * box;
        p += vec3( time * 0.28, - time * fall, time * 0.12 );
        p.x += sin( time * ( 0.5 + extra.y ) + extra.x * 40.0 ) * 0.4;
        p.z += cos( time * ( 0.4 + extra.x ) + extra.y * 40.0 ) * 0.4;
        p = mod( p - cameraPosition, box ) - box * 0.5 + cameraPosition;
        vec4 mv = viewMatrix * vec4( p, 1.0 );
        gl_Position = projectionMatrix * mv;
        float size = mix( 0.016, 0.036, extra.y * extra.y );
        float px = size * projectionMatrix[1][1] * viewHeight * 0.5 / max( 0.2, - mv.z );
        gl_PointSize = clamp( px, 1.27 * pixelRatio, 17.3 * pixelRatio );
        vec3 light = fieldAt( p ).color;
        float near = smoothstep( 0.35, 1.6, - mv.z );
        float far = 1.0 - smoothstep( 15.0, 22.0, - mv.z );
        vColor = vec4( vec3( 0.26, 0.3, 0.4 ) + light * 0.4, near * far * clamp( px / pixelRatio, 0.45, 0.9 ) * step( lfGround( p.xz ), p.y ) );
        vec2 off = p.xz - shelter.xy, along = vec2( dot( off, shelter.zw ), dot( off, vec2( - shelter.w, shelter.z ) ) );
        if ( dot( shelter.zw, shelter.zw ) > 0.5 && all( greaterThan( along, shelterBox.xy ) ) && all( lessThan( along, shelterBox.zw ) ) && p.y < shelterTop ) vColor.a = 0.0;
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vColor;
      void main() {
        float d = length( gl_PointCoord - 0.5 ) * 2.0;
        gl_FragColor = vec4( vColor.rgb, vColor.a * smoothstep( 1.0, 0.25, d ) );
      }`,
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  points.renderOrder = 5
  /** Keeps the snow out of a vehicle { place, pose } or a room, or falls everywhere again. */
  points.keepOut = (vehicle, room) => {
    const { shelter, shelterBox, shelterTop } = uniforms
    if (vehicle) {
      shelter.value.set(vehicle.place.x, vehicle.place.z, vehicle.place.dx, vehicle.place.dz)
      shelterBox.value.set(...BUS)
      shelterTop.value = vehicle.pose.y + 3.2
    } else if (room) {
      shelter.value.set(...room.frame.origin, ...room.frame.right)
      shelterBox.value.set(...room.shelter)
      shelterTop.value = 1e4
    } else shelter.value.set(0, 0, 0, 0)
  }
  return points
}

/** Steam above the pots of mulled wine. */
export function createSteam(field, sources) {
  const each = 14
  const position = []
  const seed = []
  for (const s of sources) for (let k = 0; k < each; k++) {
    position.push(...s)
    seed.push(k / each)
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  geometry.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1))
  const material = new THREE.ShaderMaterial({
    uniforms: { ...field.uniforms, time: { value: 0 }, viewHeight: { value: 1000 }, pixelRatio: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      precision highp sampler3D;
      attribute float seed;
      uniform float time, viewHeight, pixelRatio;
      ${field.pars ?? FIELD_PARS}
      varying vec4 vColor;
      void main() {
        float life = fract( time * 0.22 + seed );
        vec3 p = position + vec3( 0.13 * sin( life * 5.0 + seed * 20.0 ) + life * 0.15, life * 1.1, 0.1 * cos( life * 4.0 + seed * 30.0 ) );
        vec4 mv = viewMatrix * vec4( p, 1.0 );
        gl_Position = projectionMatrix * mv;
        gl_PointSize = min( 147.0 * pixelRatio, ( 0.14 + life * 0.42 ) * projectionMatrix[1][1] * viewHeight * 0.5 / max( 0.3, - mv.z ) );
        vColor = vec4( fieldAt( p ).color * 0.16 + 0.03, 0.16 * smoothstep( 0.0, 0.15, life ) * ( 1.0 - life ) );
      }`,
    fragmentShader: /* glsl */ `
      varying vec4 vColor;
      void main() {
        float d = length( gl_PointCoord - 0.5 ) * 2.0;
        gl_FragColor = vec4( vColor.rgb, vColor.a * pow( clamp( 1.0 - d, 0.0, 1.0 ), 1.5 ) );
      }`,
  })
  const points = new THREE.Points(geometry, material)
  points.frustumCulled = false
  return points
}
