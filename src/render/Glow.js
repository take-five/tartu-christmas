import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

/**
 * Takes the bright parts of a picture into one with a quarter of the width. One read would miss some bulbs of a chain,
 * and their glow would flicker in motion. Each of the four reads covers 2 x 2 pixels.
 */
const BRIGHT = /* glsl */ `
  uniform sampler2D tDiffuse;
  uniform float luminosityThreshold, smoothWidth;
  varying vec2 vUv;
  vec3 bright( vec2 shift ) {
    vec3 c = clamp( texture2D( tDiffuse, vUv + shift / vec2( textureSize( tDiffuse, 0 ) ) ).rgb, 0.0, 65504.0 );
    return c * smoothstep( luminosityThreshold, luminosityThreshold + smoothWidth, luminance( c ) );
  }
  void main() {
    gl_FragColor = vec4( ( bright( vec2( -1.0 ) ) + bright( vec2( 1.0 ) ) + bright( vec2( 1.0, -1.0 ) ) + bright( vec2( -1.0, 1.0 ) ) ) * 0.25, 1.0 );
  }`

/**
 * How far above the threshold a light must be to glow in full: on the street and in the hall of a mall.
 * The wide lamps of a mall fill a large part of the picture. Their full glow lay over all of it like fog.
 */
const [STREET, HALL] = [0.01, 3]
/** The share of the change between the two in one second. */
const SPEED = 4

/**
 * Glow around bright lamps, as a texture for the last pass. three.js adds the glow to the picture of the city itself.
 * For that the graphics chip must read and write all samples of the smooth edges again, a fifth of its work.
 */
export class Glow extends UnrealBloomPass {
  /** `texel` is how many pixels of the picture lie along one texel of the largest glow. three.js always takes 2. */
  constructor(resolution, strength, radius, threshold, texel = 2) {
    super(resolution, strength, radius, threshold)
    this.shrink = 2 / texel
    // Nothing reads the bright parts after the first blur across, so the blur down can use the same texture.
    this.renderTargetsVertical[0] = this.renderTargetBright
    this.compositeMaterial.uniforms.blurTexture1.value = this.renderTargetBright.texture
    if (texel > 2) this.materialHighPassFilter.fragmentShader = BRIGHT
    const quad = this._fsQuad
    const { render } = quad
    quad.render = (renderer) => {
      if (quad.material !== this.blendMaterial) render.call(quad, renderer)
    }
  }

  setSize(width, height) {
    super.setSize(width * this.shrink, height * this.shrink)
  }

  /** Call before each picture. `inHall` is true while the player is in a mall. */
  move(inHall, dt) {
    const { smoothWidth } = this.highPassUniforms
    smoothWidth.value += ((inHall ? HALL : STREET) - smoothWidth.value) * Math.min(1, dt * SPEED)
  }

  /** Makes the texture black. */
  empty(renderer) {
    renderer.setRenderTarget(this.renderTargetsHorizontal[0])
    renderer.clear()
    renderer.setRenderTarget(null)
  }

  get texture() {
    return this.renderTargetsHorizontal[0].texture
  }
}
