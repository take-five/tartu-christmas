/** Takes one texture out of the framebuffer of a render target, which can then be deleted. */
function detach(renderer, target, point) {
  const gl = renderer.getContext()
  renderer.initRenderTarget(target)
  renderer.state.bindFramebuffer(gl.FRAMEBUFFER, renderer.properties.get(target).__webglFramebuffer)
  gl.framebufferTexture2D(gl.FRAMEBUFFER, point, gl.TEXTURE_2D, null, 0)
  renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null)
}

/** Frees the colours of a shadow map. three.js always makes them, and nothing reads them. */
export function freeColour(renderer, target) {
  const gl = renderer.getContext()
  detach(renderer, target, gl.COLOR_ATTACHMENT0)
  gl.deleteTexture(renderer.properties.get(target.texture).__webglTexture)
}

/**
 * Frees the depth of the finished picture, which nothing reads. The samples of the smooth edges have a depth of their own.
 * Call it again after each change of the size, because three.js then makes all parts again.
 */
export function freeDepth(renderer, target) {
  const { depthTexture } = target
  detach(renderer, target, renderer.getContext().DEPTH_ATTACHMENT)
  depthTexture.dispose()
  // Without this three.js would make the texture again for the next picture.
  renderer.properties.get(target).__boundDepthTexture = depthTexture
}
