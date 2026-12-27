import * as THREE from 'three'
import { bodyMaterial, glassMaterial } from './material.js'
import { RADIUS, bodyGeometry, glassGeometry } from './model.js'

/**
 * The look of the tractor in the city. Another world can give Tractor.js an object with the same fields: `radius` of the wheels and of the brush,
 * `driver`, and build({ field, state, pause }), which returns what stands on the ground between the axles. show(state, seen) runs in each frame.
 */
export const REAL = {
  radius: RADIUS,
  driver: { id: 'm4', scale: 0.97, look: { coat: '#2c3e5c', hat: '#23262b', scarf: '#3a3a3e', trousers: '#2b2d33', shoes: '#1b1715', hair: '#4a3a2a', bag: '#1f2126', vest: true } },
  async build({ field, state, pause }) {
    const body = await bodyGeometry(pause)
    await pause()
    return [new THREE.Mesh(body, bodyMaterial(field, state)), new THREE.Mesh(glassGeometry(), glassMaterial(field))]
  },
  show() {},
}
