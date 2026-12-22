import * as THREE from 'three'

const SMALL = { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat }
const LARGE = { type: THREE.HalfFloatType, format: THREE.RGBAFormat }

/**
 * The format for the picture before tone mapping. The small one has no transparency, which the picture does not need,
 * and 4 bytes for each sample instead of 8. A browser without the extension or without smooth edges in it gets the large one.
 */
export function colourFormat(gl, samples) {
  if (!gl.getExtension('EXT_color_buffer_float')) return LARGE
  const counts = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES) ?? []
  return Math.max(0, ...counts) >= samples ? SMALL : LARGE
}
