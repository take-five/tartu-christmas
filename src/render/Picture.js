import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { Glow } from './Glow.js'
import { LastPass } from './LastPass.js'
import { colourFormat } from './colourFormat.js'

const SAMPLES = 4
// Drawn pixels for each point of the screen. More of them cost much power and are hard to see on a small dense screen.
const SHARP = 1.25
const SAVER = 1

export function createRenderer() {
  // Together with float depth this separates layers of 1 mm at any distance. A 24-bit depth needs 5 mm at 100 m.
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance', reversedDepthBuffer: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.05
  // The composer renders several passes, and the counts must cover all of them.
  renderer.info.autoReset = false
  return renderer
}

/** The final picture: glow around lamps, tone mapping, dark corners and a little grain. */
export class Picture {
  #mostPixels = SHARP

  /** `points` are materials with a size in pixels. They need the height of the view and the pixel ratio. */
  constructor(renderer, scene, camera, points) {
    Object.assign(this, { renderer, camera, points })
    // No pass reads the depth, and without this setting three.js copies it after each picture.
    const target = new THREE.WebGLRenderTarget(1, 1, { ...colourFormat(renderer.getContext(), SAMPLES), samples: SAMPLES, resolveDepthBuffer: false })
    // three.js takes the type of the depth from this texture. Without a texture it uses 24 bits.
    if (renderer.capabilities.reversedDepthBuffer) target.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType)
    this.composer = new EffectComposer(renderer, target)
    const glow = new Glow(new THREE.Vector2(1, 1), 0.42, 0.62, 1.0)
    this.last = new LastPass(glow.texture)
    for (const pass of [new RenderPass(scene, camera), glow, this.last]) this.composer.addPass(pass)
    addEventListener('resize', () => this.resize())
    this.resize()
  }

  set saver(isOn) {
    this.#mostPixels = isOn ? SAVER : SHARP
    this.resize()
  }

  resize() {
    const { renderer, composer, camera } = this
    renderer.setPixelRatio(Math.min(devicePixelRatio, this.#mostPixels))
    renderer.setSize(innerWidth, innerHeight)
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.fov = innerWidth < innerHeight ? 76 : 62
    camera.updateProjectionMatrix()
    for (const { uniforms } of this.points) {
      uniforms.viewHeight.value = innerHeight * renderer.getPixelRatio()
      uniforms.pixelRatio.value = renderer.getPixelRatio()
    }
  }

  draw(t, dt) {
    for (const { uniforms } of this.points) uniforms.time.value = t
    this.last.uniforms.time.value = t % 10
    this.composer.render(dt)
  }
}
