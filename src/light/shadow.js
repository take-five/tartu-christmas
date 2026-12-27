import * as THREE from 'three'
import { freeColour } from '../render/spareAttachment.js'

/** The map reaches 70 m or more to each side, so the player stays well inside it between redraws. */
export const REDRAW_DISTANCE = 24

const DIRECTION = new THREE.Vector3(45, -95, -60)

/**
 * The map that three.js would make itself for PCFShadowMap, but with two bytes of depth. Their steps of 3 mm are far smaller
 * than the bias. three.js also wants a colour, which nothing reads, so it has one byte until `trim` removes it. Both save 101 MB.
 */
function depthOnly({ x, y }, reversed) {
  const map = new THREE.WebGLRenderTarget(x, y, { format: THREE.RedFormat })
  const depth = new THREE.DepthTexture(x, y, THREE.UnsignedShortType)
  map.depthTexture = Object.assign(depth, { compareFunction: reversed ? THREE.GreaterEqualCompare : THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter })
  return map
}

/** Soft light from the cloudy sky, with a shadow map that moves with the player. */
export class PlayerShadow {
  light = new THREE.DirectionalLight('#9db4ea', 0.24)
  drawnAt = new THREE.Vector3(Infinity, 0, 0)

  /** `reversed` is true when the renderer stores near things with a large depth. `size` is the side of the map in texels, and with 0 nothing has a shadow.
   * The last options are for another light than that of the clouds, and `direction` is about 120 m long. */
  constructor(reversed = false, size = 4096, { colour, strength, direction = DIRECTION } = {}) {
    const { shadow } = this.light
    this.direction = direction
    if (colour) this.light.color.set(colour)
    if (strength) this.light.intensity = strength
    this.light.position.copy(direction).negate()
    if (!size) return
    this.light.castShadow = true
    shadow.mapSize.set(size, size)
    Object.assign(shadow.camera, { left: -115, right: 115, top: 70, bottom: -70, near: 10, far: 200 })
    // three.js does this only for a map that it makes itself.
    shadow.camera._reversedDepth = reversed
    shadow.camera.updateProjectionMatrix()
    shadow.map = depthOnly(shadow.mapSize, reversed)
    // In texels, so the edges are equally soft at every size.
    shadow.radius = (9 * size) / 4096
    shadow.normalBias = 0.12
    shadow.autoUpdate = false
    const turn = new THREE.Matrix4().lookAt(new THREE.Vector3(), direction, shadow.camera.up)
    this.axes = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    turn.extractBasis(...this.axes)
    this.texel = [230 / shadow.mapSize.x, 140 / shadow.mapSize.y]
  }

  /** Frees the colours of the map. Call it once, before the first picture. */
  trim(renderer) {
    const { map } = this.light.shadow
    if (map) freeColour(renderer, map)
  }

  /** Draws the map again at the next render, for example after a tile was loaded. */
  redraw() {
    // The renderer takes this back only when it draws a map.
    if (this.light.castShadow) this.light.shadow.needsUpdate = true
  }

  follow(position) {
    if (!this.light.castShadow || position.distanceTo(this.drawnAt) < REDRAW_DISTANCE) return
    this.drawnAt.copy(position)
    // Whole-texel steps keep every shadow edge on the same texels, so edges do not shimmer.
    const [right, up, back] = this.axes
    const steps = [right, up].map((axis, i) => Math.round(position.dot(axis) / this.texel[i]) * this.texel[i])
    this.light.target.position.set(0, 0, 0)
      .addScaledVector(right, steps[0])
      .addScaledVector(up, steps[1])
      .addScaledVector(back, position.dot(back))
    this.light.position.copy(this.light.target.position).sub(this.direction)
    this.redraw()
  }
}
