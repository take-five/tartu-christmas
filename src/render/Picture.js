import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'

const FINISH = {
  uniforms: { tDiffuse: { value: null }, time: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float time;
    varying vec2 vUv;
    void main() {
      vec3 c = texture2D( tDiffuse, vUv ).rgb;
      vec2 d = vUv - 0.5;
      c *= 1.0 - dot( d, d ) * 0.55;
      float grain = fract( sin( dot( gl_FragCoord.xy + time, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
      gl_FragColor = vec4( c + ( grain - 0.5 ) * 0.014, 1.0 );
    }`,
}

export function createRenderer() {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' })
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
  /** `points` are materials that need the height of the view in pixels. */
  constructor(renderer, scene, camera, points) {
    Object.assign(this, { renderer, camera, points })
    this.composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
    // The city is drawn into the second target, because the first pass does not swap them. The first one only
    // receives finished pictures. Smooth edges and depth would take over 100 MB there without any use.
    Object.assign(this.composer.renderTarget1, { samples: 0, depthBuffer: false })
    this.composer.addPass(new RenderPass(scene, camera))
    this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(1, 1), 0.42, 0.62, 1.0))
    this.composer.addPass(new OutputPass())
    this.finish = new ShaderPass(FINISH)
    this.composer.addPass(this.finish)
    addEventListener('resize', () => this.resize())
    this.resize()
  }

  resize() {
    const { renderer, composer, camera } = this
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.setSize(innerWidth, innerHeight)
    composer.setPixelRatio(renderer.getPixelRatio())
    composer.setSize(innerWidth, innerHeight)
    camera.aspect = innerWidth / innerHeight
    camera.fov = innerWidth < innerHeight ? 76 : 62
    camera.updateProjectionMatrix()
    for (const { uniforms } of this.points) uniforms.viewHeight.value = innerHeight * renderer.getPixelRatio()
  }

  draw(t, dt) {
    for (const { uniforms } of this.points) uniforms.time.value = t
    this.finish.uniforms.time.value = t % 10
    this.composer.render(dt)
  }
}
