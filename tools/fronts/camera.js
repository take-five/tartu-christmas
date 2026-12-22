// Cameras of photos, as { width, height, position, target, up, fovY, centre }, for the page and for Node.
import * as THREE from 'three'

/**
 * Sets a three.js camera so that it draws the part `crop` { x, y, w, h } of the photo, in pixels of the photo.
 * Nothing nearer than `near` is drawn, because trees and lamps of the page can stand between the camera and the house.
 */
export function aim(camera, { width, height, position, target, up, fovY, centre }, crop, near = 0.3) {
  camera.position.set(...position)
  camera.up.set(...up)
  camera.lookAt(...target)
  camera.near = near
  camera.far = near + 1500
  camera.fov = fovY
  camera.aspect = width / height
  // The axis of the lens can be away from the middle of the photo.
  camera.setViewOffset(width, height, crop.x + width / 2 - centre[0], crop.y + height / 2 - centre[1], crop.w, crop.h)
  camera.updateMatrixWorld()
}

/** The depth just in front of the nearest of these points that the camera can see. */
export function nearOf(data, points) {
  const axis = new THREE.Vector3(...data.target).sub(new THREE.Vector3(...data.position)).normalize()
  const depths = points.map((p) => new THREE.Vector3(...p).sub(new THREE.Vector3(...data.position)).dot(axis))
  return Math.max(0.3, Math.min(...depths) - 3)
}

/** The part of the photo with these points [x, y, z] and a margin around them, or null when the photo does not show them. */
export function cropAround(data, points, margin = 0.08) {
  const { width, height } = data
  const camera = new THREE.PerspectiveCamera()
  aim(camera, data, { x: 0, y: 0, w: width, h: height })
  const seen = points.map((p) => new THREE.Vector3(...p)).filter((p) => p.clone().applyMatrix4(camera.matrixWorldInverse).z < -0.5).map((p) => p.project(camera))
  if (!seen.length) return null
  const range = (values, size) => {
    const [low, high] = [Math.min(...values), Math.max(...values)]
    const extra = (high - low) * margin
    return [Math.max(0, Math.round(low - extra)), Math.min(size, Math.round(high + extra))]
  }
  const [x0, x1] = range(seen.map((p) => ((p.x + 1) / 2) * width), width)
  const [y0, y1] = range(seen.map((p) => ((1 - p.y) / 2) * height), height)
  return x1 - x0 > 20 && y1 - y0 > 20 ? { x: x0, y: y0, w: x1 - x0, h: y1 - y0 } : null
}
