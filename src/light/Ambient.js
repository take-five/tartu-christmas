import * as THREE from 'three'
import { colourFormat } from '../render/colourFormat.js'
import { inside } from '../geo/polygon.js'
import { drawAll, inSteps, pause } from '../render/loading.js'
import { locate, place, FOUNTAIN } from '../square/layout.js'

const EYE = 3.2
/** The sky dome has a radius of 900 m. */
const VIEW = 1000
const BLEND_SECONDS = 1.2
const ADAPT_SECONDS = 0.8
/** Metres above the ground where the roofs end. */
const HIGH = 12
const RIVER_REACH = 26

// Where the light of each kind of place is captured. All points are in the tiles of the first view.
const ZONES = {
  square: place(FOUNTAIN.u + 9, FOUNTAIN.v + 3),
  street: [-43, -141],
  hill: [-345, -95],
  river: [150, -95],
  park: [233, -298],
}

// Eyes adapt to a dark park. A lighter ambient there stands for it.
// Far from all lamps the eyes adapt more, from 15 m to 45 m. There the snow would be almost black.
const DARK = { from: 15, to: 45, gain: 0.9 }
const LOOK_SECONDS = 0.3
/** The work between two pauses while the light of a place is prepared. */
const STEP_MS = 20
const STRENGTH = { square: 1.25, street: 1.25, river: 1.4, park: 1.5, hill: 1.5 }

/** How much stronger the ambient light is at this distance from the nearest lamp. */
export const gainAt = (metres) => 1 + DARK.gain * THREE.MathUtils.smoothstep(metres, DARK.from, DARK.to)

/** The kind of place at a position. */
export function zoneAt(x, y, z, { parks, terrain, centreArea }) {
  const [u, v] = locate(x, z)
  if (u > -45 && u < 124 && Math.abs(v) < 26) return 'square'
  // From above the roofs most of the light comes from the sky.
  if (y > terrain.ground(x, z) + HIGH) return 'river'
  // Beyond the centre the streets are wide and have few lamps.
  if (centreArea && !inside(centreArea, x, z)) return 'park'
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) if (terrain.bed(x + dx * RIVER_REACH, z + dz * RIVER_REACH) < terrain.level) return 'river'
  const park = parks.find((p) => inside(p.ring, x, z))
  if (!park) return 'street'
  return park.name === 'Toomemägi' ? 'hill' : 'park'
}

/**
 * The target that PMREMGenerator would make itself, but in the given format. Six pictures with 8 bytes for each texel
 * take 100 MB, and the light needs no transparency. The smallest level has 8 texels along a side.
 */
export function lightMap(size, format) {
  const target = new THREE.WebGLCubeRenderTarget(size, { ...format, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: false, depthBuffer: false })
  for (let side = size; side >= 8; side /= 2) target.texture.mipmaps.push({ width: side, height: side })
  target.texture.isPMREMTexture = true
  return target
}

/**
 * Reflections and ambient light. They come from pictures of five places, taken
 * once at the start. The light changes slowly when the player goes to another
 * kind of place, so the hill does not have the warm glow of the square.
 */
export class Ambient {
  maps = {}
  zone = 'square'
  /** Seconds that each level of the current light still has to blend. */
  left = []
  level = 0
  gain = 1
  sinceLook = 0

  /** `glossy` materials have their own strength of reflections. `size` is the side of the pictures in texels.
   * `places` and `strength` replace those of the city for some or all kinds of places, and there can be more kinds: `nameOf(zone, x, z)` chooses
   * one of them, and `prepare(zone)` runs before its picture. */
  constructor(renderer, scene, city, field, glossy, size = 512, { places = {}, strength = STRENGTH, nameOf = (zone) => zone, prepare = () => {} } = {}) {
    Object.assign(this, { renderer, scene, city, field, glossy, size, strength, nameOf, prepare, places: { ...ZONES, ...places } })
    this.material = blendMaterial()
    this.box = new THREE.Mesh(new THREE.BoxGeometry(2, 2, 2), this.material)
    this.stage = new THREE.Scene().add(this.box)
    this.dark = this.#dark()
  }

  /** Changes to the light of a place at once, after a jump. */
  jump() {
    this.zone = null
    this.instant = true
  }

  /** Black light before the pictures are taken. Without any light three.js would use other shaders, and it would link all of them a second time after the pictures. */
  #dark() {
    const { renderer, scene, size } = this
    const dark = lightMap(size, colourFormat(renderer.getContext(), 1))
    renderer.initRenderTarget(dark)
    scene.environment = dark.texture
    return dark
  }

  /** Takes the pictures of the places in steps. `prepare(eye)` moves everything that follows the viewer to the place of the picture. With `preparesAll`, the graphics driver gets the materials in small parts before. */
  async capture(prepare, preparesAll = false) {
    const { renderer, scene, field } = this
    const format = colourFormat(renderer.getContext(), 1)
    const probe = new THREE.WebGLCubeRenderTarget(this.size, { ...format, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter })
    const camera = new THREE.CubeCamera(0.3, VIEW, probe)
    const generator = new THREE.PMREMGenerator(renderer)
    for (const [zone, [x, z]] of Object.entries(this.places)) {
      await inSteps(field.prepare(x, z), STEP_MS)
      camera.position.set(x, this.city.terrain.ground(x, z) + EYE, z)
      this.prepare(zone)
      prepare(camera.position)
      if (preparesAll && zone === Object.keys(this.places)[0]) await drawAll(renderer, scene, () => {
        renderer.setRenderTarget(probe)
        renderer.render(scene, camera.children[0])
        renderer.setRenderTarget(null)
      })
      camera.update(renderer, scene)
      this.maps[zone] = generator.fromCubemap(probe.texture, lightMap(this.size, format))
      if (zone === 'square') this.current = generator.fromCubemap(probe.texture, lightMap(this.size, format))
      this.prepare(null)
      await pause()
    }
    generator.dispose()
    probe.dispose()
    this.dark.dispose()
    scene.environment = this.current.texture
    scene.environmentIntensity = this.strength.square
    for (const m of this.glossy) {
      m.envMap = this.current.texture
      m.needsUpdate = true
    }
  }

  follow({ x, y, z }, dt) {
    const zone = this.nameOf(zoneAt(x, y, z, this.city), x, z)
    if (zone !== this.zone) {
      this.zone = zone
      this.time = 0
      this.left = this.current.texture.mipmaps.map(() => (this.instant ? 0 : BLEND_SECONDS))
      if (this.instant) {
        this.scene.environmentIntensity = this.strength[zone]
        // The lamps of the new place can still be missing.
        this.gain = 1
        this.sinceLook = 0
        this.left.forEach((_, level) => this.mix(level, 1))
        this.left = []
      }
      this.instant = false
    }
    this.sinceLook += dt
    if (this.sinceLook > LOOK_SECONDS) {
      this.sinceLook = 0
      const isHigh = y > this.city.terrain.ground(x, z) + HIGH
      this.gain = isHigh ? 1 : gainAt(this.field.nearestLamp(x, z, DARK.to))
    }
    this.scene.environmentIntensity += (this.strength[zone] * this.gain - this.scene.environmentIntensity) * (1 - Math.exp(-dt / ADAPT_SECONDS))
    if (!this.left.some((s) => s > 0)) return
    this.time += dt
    const still = Math.max(0, BLEND_SECONDS - this.time)
    // One level in each frame, because all levels take 50 draw calls. Each step mixes a
    // share of the goal into the current light. The last step of a level is the whole goal.
    this.level = (this.level + 1) % this.left.length
    if (this.left[this.level] <= 0) return
    this.mix(this.level, 1 - still / this.left[this.level])
    this.left[this.level] = still
  }

  mix(level, share) {
    const { renderer, stage, current, material, size } = this
    material.uniforms.goal.value = this.maps[this.zone].texture
    material.uniforms.share.value = share
    const { autoClear } = renderer
    renderer.autoClear = false
    const camera = new THREE.CubeCamera(0.1, 10, current)
    material.uniforms.level.value = level
    camera.activeMipmapLevel = level
    // The renderer does not scale the viewport to the level.
    current.viewport.set(0, 0, size >> level, size >> level)
    camera.update(renderer, stage)
    current.viewport.set(0, 0, size, size)
    renderer.autoClear = autoClear
  }
}

const blendMaterial = () => new THREE.ShaderMaterial({
  uniforms: { goal: { value: null }, level: { value: 0 }, share: { value: 0 } },
  side: THREE.BackSide,
  transparent: true,
  depthTest: false,
  depthWrite: false,
  toneMapped: false,
  vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
  fragmentShader: /* glsl */ `
    uniform samplerCube goal;
    uniform float level, share;
    varying vec3 vDir;
    void main() { gl_FragColor = vec4( textureLod( goal, vDir, level ).rgb, share ); }`,
})
