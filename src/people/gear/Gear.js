import * as THREE from 'three'
import { gearMaterial } from './material.js'

/** Joins { geometry, colour, dye, kind } to one geometry for gearMaterial(). The colour is a linear [r, g, b]. */
export function joinParts(parts) {
  const numbers = { position: [], normal: [], color: [], dye: [], kind: [] }
  for (const { geometry, colour, dye = 0, kind = 0 } of parts) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry
    const { position, normal } = flat.attributes
    for (let i = 0; i < position.count; i++) {
      numbers.position.push(position.getX(i), position.getY(i), position.getZ(i))
      numbers.normal.push(normal.getX(i), normal.getY(i), normal.getZ(i))
      numbers.color.push(...colour)
      numbers.dye.push(dye)
      numbers.kind.push(kind)
    }
  }
  const joined = new THREE.BufferGeometry()
  for (const [name, list] of Object.entries(numbers)) joined.setAttribute(name, new THREE.Float32BufferAttribute(list, name === 'dye' || name === 'kind' ? 1 : 3))
  return joined
}

/** Things of people in one draw call. Call put() for each one in a frame, and then finish(). */
export class Gear {
  count = 0

  constructor(geometry, field, most, material = gearMaterial(field)) {
    this.most = most
    this.look = new THREE.InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(THREE.DynamicDrawUsage)
    this.mesh = new THREE.InstancedMesh(geometry.setAttribute('look', this.look), material, most)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    Object.assign(this.mesh, { frustumCulled: false, visible: false, receiveShadow: true })
  }

  put(matrix, colour, kind = 0) {
    if (this.count >= this.most) return
    this.mesh.setMatrixAt(this.count, matrix)
    this.look.setXYZW(this.count++, ...colour, kind)
  }

  finish() {
    const { mesh, look, count } = this
    Object.assign(mesh, { count, visible: count > 0 })
    for (const attribute of [mesh.instanceMatrix, look]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, count * attribute.itemSize)
      attribute.needsUpdate = count > 0
    }
    this.count = 0
  }
}
