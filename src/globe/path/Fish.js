import * as THREE from 'three'
import { FBM, NOISE } from '../../light/LightField.js'
import { REACH } from '../../people/material.js'
import { rng } from '../../random.js'
import { loadFigure } from '../felt/figures/load.js'
import { ICE_LAYERS } from '../ice.js'
import { FISH_REST, KINDS, SWIM } from './fishKinds.js'

/** The fish are in this square around the bridge, in metres to each side of the middle. */
const AROUND = 40
/** They are drawn for a player this close to the bridge, in metres. */
const SIGHT = 170
/** The bit of a tuft of fibres, as in tools/globe/figures/kit.py. Nobody sees single fibres through the ice. */
const FIBRE = 2

/**
 * The triangles of one kind from the common model, with its middle at [0, 0, 0] and a length of about 1 m along z. The highest triangles come first,
 * because the fish let some light through: the lower ones behind them then fail the depth test and don't shine through. The last two triangles are for the glow.
 */
export function shapeOf(model, kind) {
  const [bone, rest] = [Object.keys(FISH_REST).indexOf(kind), FISH_REST[kind]]
  const { position, normal, uv, skinIndex, skinWeight, ink } = model.attributes
  const isOwn = (i) => [0, 1, 2, 3].some((k) => skinWeight.getComponent(i, k) > 0.5 && skinIndex.getComponent(i, k) === bone) && !(ink.getW(i) & FIBRE)
  const all = model.index.array
  const faces = []
  for (let i = 0; i < all.length; i += 3) if (isOwn(all[i])) faces.push([all[i], all[i + 1], all[i + 2]])
  const high = ([a, b, c]) => position.getY(a) + position.getY(b) + position.getY(c)
  faces.sort((a, b) => high(b) - high(a))
  const [places, index] = [new Map(), []]
  const lists = { position: [], normal: [], uv: [], ink: [] }
  for (const i of faces.flat()) {
    if (!places.has(i)) {
      places.set(i, places.size)
      lists.position.push(position.getX(i) * REACH - rest.x, position.getY(i) * REACH - rest.y, position.getZ(i) * REACH - rest.z)
      lists.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      lists.uv.push(uv.getX(i), uv.getY(i))
      lists.ink.push(...[ink.getX(i), ink.getY(i), ink.getZ(i)].map((v) => (v / 255) ** 2.2), 0)
    }
    index.push(places.get(i))
  }
  const first = places.size
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    lists.position.push(x * 0.8, 0, z * 1.15)
    lists.normal.push(0, 1, 0)
    lists.uv.push(x, z)
    lists.ink.push(0, 0, 0, 1)
  }
  index.push(first, first + 2, first + 1, first, first + 3, first + 2)
  const geometry = new THREE.InstancedBufferGeometry().setIndex(index)
  for (const [name, size] of [['position', 3], ['normal', 3], ['uv', 2], ['ink', 4]]) geometry.setAttribute(name, new THREE.Float32BufferAttribute(lists[name], size))
  return geometry
}

/** The ways of the fish of each kind: { home: [x, depth, z], swim: [half axis, half axis, turn, speed], size }. All of a way is over deep water. */
export function waysOf({ bed, level }, [x, z], random = rng(64)) {
  return Object.fromEntries(Object.entries(KINDS).map(([kind, { count, size, way, speed, deep }]) => {
    const ways = []
    for (let tries = 0; ways.length < count && tries < 3000; tries++) {
      const [cx, cz, a, b, turn] = [x + random.range(-AROUND, AROUND), z + random.range(-AROUND, AROUND), random.range(...way[0]), random.range(...way[1]), random() * Math.PI * 2]
      const isWet = Array.from({ length: 12 }, (_, k) => (k * Math.PI) / 6).every((k) => {
        const [p, q] = [Math.cos(k) * (a + 1), Math.sin(k) * (b + 1)]
        return level - 1 > bed(cx + p * Math.cos(turn) - q * Math.sin(turn), cz + p * Math.sin(turn) + q * Math.cos(turn))
      })
      if (isWet) ways.push({ home: [cx, random.range(...deep), cz], swim: [a, b, turn, random.range(...speed) * random.pick([-1, 1])], size: random.range(...size) })
    }
    return [kind, ways]
  }))
}

/**
 * Knitted fish that swim below the ice around Kaarsild, in one draw call for each kind. The ice is a solid surface, so each point of a fish is drawn
 * at the place on the ice where its light comes out. The cracks, the tracks and the snow of the ice are left out of the fish there, because they lie over it.
 */
export class Fish {
  constructor(terrain, middle, prepare = async () => {}, noise = 4) {
    this.middle = { x: middle[0], z: middle[1] }
    this.uniforms = { time: { value: 0 }, shown: { value: 0 }, ice: { value: terrain.level } }
    this.noise = noise
    this.mesh = new THREE.Group()
    this.ready = this.#load(waysOf(terrain, middle), prepare).catch((error) => console.warn('The fish are missing:', error))
  }

  async #load(ways, prepare) {
    const { levels: [model], colour, relief } = await loadFigure('fish')
    let number = 0
    const group = new THREE.Group()
    for (const [kind, all] of Object.entries(ways)) {
      const geometry = shapeOf(model, kind)
      const put = (name, size, list) => geometry.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(list), size))
      put('home', 3, all.flatMap(({ home }) => home))
      put('swim', 4, all.flatMap(({ swim }) => swim))
      put('look', 2, all.flatMap(({ size }) => [size, number++]))
      geometry.instanceCount = all.length
      const mesh = new THREE.Mesh(geometry, fishMaterial({ ...this.uniforms, colours: { value: colour }, relief: { value: relief }, glow: { value: new THREE.Color(KINDS[kind].glow) } }, this.noise))
      // A glow writes depth too. Each later one is a little higher, or its square would cut a straight edge into the light of the others.
      Object.assign(mesh, { frustumCulled: false, renderOrder: 3 + number / 1000 })
      group.add(mesh)
    }
    await prepare(group, [colour, relief])
    this.mesh.add(group)
  }

  /** `shown` goes from 0 to 1 when the river wakes. */
  update(time, shown, player) {
    this.uniforms.time.value = time
    this.uniforms.shown.value = shown
    this.mesh.visible = shown > 0 && Math.hypot(player.x - this.middle.x, player.z - this.middle.z) < SIGHT
  }
}

const fishMaterial = (uniforms, noise) => new THREE.ShaderMaterial({
  uniforms,
  // The glow only adds light, and the body covers most of the ice. One blending does both.
  transparent: true, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: /* glsl */ `
    attribute vec3 home;
    attribute vec4 swim, ink;
    attribute vec2 look;
    uniform float time, ice;
    varying vec2 vThread;
    varying vec3 vGlow;
    varying vec3 vNormalW, vDeep;
    varying vec2 vIce;
    /** Where the light of a point leaves the ice on its way to the eye. It bends there, so a fish far away is seen from above and does not stand on the ice. */
    vec3 surfaceOf( vec3 deep ) {
      vec2 to = deep.xz - cameraPosition.xz;
      float high = max( 0.05, cameraPosition.y - ice ), down = ice - deep.y, whole = max( 0.001, length( to ) ), at = whole * high / ( high + down );
      for ( int i = 0; i < 5; i ++ ) at = mix( at, whole - down * at / sqrt( ${(SWIM.bends ** 2).toFixed(4)} * ( high * high + at * at ) - at * at ), 0.7 );
      return vec3( cameraPosition.x + to.x * at / whole, ice, cameraPosition.z + to.y * at / whole );
    }
    void main() {
      float a = time * swim.w / max( swim.x, swim.y ) + home.x;
      vec2 on = vec2( cos( a ) * swim.x, sin( a ) * swim.y ), way = normalize( vec2( - sin( a ) * swim.x, cos( a ) * swim.y ) * sign( swim.w ) );
      mat2 turn = mat2( cos( swim.z ), sin( swim.z ), - sin( swim.z ), cos( swim.z ) );
      on = turn * on;
      way = turn * way;
      vec3 middle = vec3( home.x + on.x, ice - home.y + ${SWIM.sway} * sin( time * 0.5 + home.z ), home.z + on.y );
      vec3 ahead = vec3( way.x, 0.0, way.y ), side = vec3( way.y, 0.0, - way.x ), up = vec3( 0.0, 1.0, 0.0 );
      // A viewer above sees only a back. The fish leans to its side a little, so its shape can be read from there.
      vec3 eye = normalize( surfaceOf( middle ) - middle );
      float lean = - ${SWIM.lean} * asin( clamp( eye.y, 0.0, 1.0 ) ) * smoothstep( 0.0, 0.5, abs( dot( side, eye ) ) ) * sign( dot( side, eye ) );
      vec3 s = side * cos( lean ) - up * sin( lean ), u = up * cos( lean ) + side * sin( lean );
      // The body bends to both sides, more at the tail.
      float wag = time * ( 1.5 + 3.5 * abs( swim.w ) ) + home.z, soft = 0.55 - position.z;
      float bend = ink.w > 0.5 ? 0.0 : ${SWIM.bend} * soft * soft * sin( wag + position.z * 3.2 );
      float slope = ink.w > 0.5 ? 0.0 : ${SWIM.bend} * ( 3.2 * soft * soft * cos( wag + position.z * 3.2 ) - 2.0 * soft * sin( wag + position.z * 3.2 ) );
      vec3 q = position + vec3( bend, 0.0, 0.0 );
      vec3 n = normalize( vec3( normal.x, normal.y, normal.z - slope * normal.x ) );
      vNormalW = s * n.x + u * n.y + ahead * n.z;
      vDeep = middle + look.x * ( ink.w > 0.5 ? side * q.x + ahead * q.z : s * q.x + u * q.y + ahead * q.z );
      vec3 p = surfaceOf( vDeep );
      // A few millimetres above the ice for the depth test, less than the holes and the feet on it. What is further from the eye lies lower, and the glow lowest.
      float above = ink.w > 0.5 ? 0.002 + 0.00006 * look.y : 0.006 + 0.018 / ( 1.0 + distance( p, vDeep ) );
      p = mix( p, cameraPosition, above / max( 0.05, cameraPosition.y - ice ) );
      vThread = uv;
      vGlow = vec3( ink.w > 0.5 ? uv : position.xz / vec2( 0.8, 1.15 ), ink.w );
      vIce = p.xz;
      gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
    }`,
  fragmentShader: /* glsl */ `
    uniform float shown, ice;
    uniform sampler2D colours, relief;
    uniform vec3 glow;
    varying vec2 vThread;
    varying vec3 vGlow;
    varying vec3 vNormalW, vDeep;
    varying vec2 vIce;
    ${NOISE}
    ${FBM[noise]}
    ${ICE_LAYERS}
    void main() {
      float down = ice - vDeep.y;
      vec3 sight = vec3( vIce.x, ice, vIce.y ) - cameraPosition;
      float away = length( sight );
      // Ice and water make the picture softer. Far away it is small already, and a softer one there mixes the colours of all the kinds.
      vec4 thread = texture2D( colours, vThread, ( 0.8 + 0.8 * down ) * ( 1.0 - smoothstep( 4.0, 12.0, away ) ) );
      vec2 slope = texture2D( relief, vThread ).rg * 2.0 - 1.0;
      vec3 px = dFdx( vDeep ), py = dFdy( vDeep );
      vec2 tx = dFdx( vThread ), ty = dFdy( vThread );
      float r = dot( vGlow.xy, vGlow.xy );
      vec3 shine = glow * shown * 0.4 * exp( - 3.0 * r ) * smoothstep( 1.0, 0.5, r );
      if ( vGlow.z > 0.5 ) {
        gl_FragColor = vec4( shine, 0.0 );
        return;
      }
      // The haze of the night and the ice make all colours paler, so these start stronger.
      vec3 wool = max( vec3( 0.0 ), mix( vec3( dot( thread.rgb, vec3( 0.3, 0.6, 0.1 ) ) ), thread.rgb, 1.3 ) );
      vec3 normal = normalize( vNormalW );
      vec3 a = cross( py, normal ), b = cross( normal, px );
      vec3 t = a * tx.x + b * ty.x, s = a * tx.y + b * ty.y;
      float most = max( dot( t, t ), dot( s, s ) );
      if ( most > 0.0 ) normal = normalize( normal + ( t * slope.x + s * slope.y ) * inversesqrt( most ) );
      vec3 eye = normalize( vec3( vIce.x, ice, vIce.y ) - vDeep );
      float edge = 1.0 - max( 0.0, dot( normal, eye ) );
      vec3 light = vec3( 0.4 ) + vec3( 0.5 ) * max( 0.0, 0.6 * normal.y + 0.5 * dot( normal, eye ) ) + glow * edge * edge * 0.5;
      // Deeper water takes the colour away.
      vec3 colour = mix( vec3( 0.05, 0.2, 0.34 ), wool * light, exp( - 0.3 * down ) );
      Ice over = iceAt( vIce, sight.xz / max( 0.18 * away, - sight.y ), away, 0.0 );
      float lines = max( max( over.wide, 0.5 * over.deep ), max( over.cut, 0.6 * over.marks ) );
      float clear = ( 0.9 - 0.25 * smoothstep( 0.35, 0.75, over.cloud ) ) * ( 1.0 - 0.55 * lines );
      // The outline is soft too.
      clear *= 1.0 - 0.7 * smoothstep( 0.55, 1.0, edge );
      // The wool shines through the cracks, so they are paler over a fish than next to it.
      gl_FragColor = vec4( colour * clear + vec3( 0.1, 0.16, 0.2 ) * lines, clear ) * shown * ( 1.0 - over.drift );
      // The body stands in front of its own glow. Without this, snow over a fish would show a grey outline of it.
      gl_FragColor.rgb += shine * ( 1.0 - gl_FragColor.a );
    }`,
})
