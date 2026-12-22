import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'

/**
 * Glow around bright lamps, as a texture for the last pass. three.js adds the glow to the picture of the city itself.
 * For that the graphics chip must read and write all samples of the smooth edges again, a fifth of its work.
 */
export class Glow extends UnrealBloomPass {
  constructor(...args) {
    super(...args)
    const quad = this._fsQuad
    const { render } = quad
    quad.render = (renderer) => {
      if (quad.material !== this.blendMaterial) render.call(quad, renderer)
    }
  }

  get texture() {
    return this.renderTargetsHorizontal[0].texture
  }
}
