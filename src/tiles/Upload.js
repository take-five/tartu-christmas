import * as THREE from 'three'
import { PACKED_SIZE } from './pack.js'

/**
 * Sends the arrays of one mesh to the graphics card in slices, because the walls of one tile can have 7 MB and make a picture
 * late. three.js sends a buffer whole, so the buffers are made here. `geometry` is ready to be drawn when `isDone`.
 */
export class Upload {
  geometry = new THREE.BufferGeometry()
  #sent = 0

  constructor(gl, { arrays, sphere }) {
    this.gl = gl
    this.waiting = Object.entries(arrays)
    this.geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(...sphere.slice(0, 3)), sphere[3])
  }

  get isDone() {
    return this.waiting.length === 0
  }

  /** Sends at most this many bytes. */
  send(bytes) {
    // This target leaves the state of three.js as it is, and it takes buffers of any kind.
    const { gl, waiting } = this
    const target = gl.COPY_WRITE_BUFFER
    while (waiting.length && bytes > 0) {
      const [name, array] = waiting[0]
      this.buffer ??= name === 'index' ? this.#indexBuffer() : gl.createBuffer()
      gl.bindBuffer(target, this.buffer)
      if (!this.#sent) gl.bufferData(target, array.byteLength, gl.STATIC_DRAW)
      const count = Math.min(array.length - this.#sent, Math.ceil(bytes / array.BYTES_PER_ELEMENT))
      gl.bufferSubData(target, this.#sent * array.BYTES_PER_ELEMENT, array, this.#sent, count)
      this.#sent += count
      bytes -= count * array.BYTES_PER_ELEMENT
      if (this.#sent < array.length) break
      this.#add(name, array)
      waiting.shift()
      this.buffer = null
      this.#sent = 0
    }
    gl.bindBuffer(target, null)
  }

  /**
   * WebGL accepts a buffer as an index only when that was its first target. The vertex array object of the mesh that was drawn
   * last would take this index, and is put aside for that reason.
   */
  #indexBuffer() {
    const { gl } = this
    const buffer = gl.createBuffer()
    const last = gl.getParameter(gl.VERTEX_ARRAY_BINDING)
    gl.bindVertexArray(null)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffer)
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null)
    gl.bindVertexArray(last)
    return buffer
  }

  /** The arrays have the number types of pack.js. */
  #add(name, array) {
    const { gl, geometry, buffer } = this
    const of = (type, size, bytes = array.BYTES_PER_ELEMENT, normalized = false) => new THREE.GLBufferAttribute(buffer, type, size, bytes, array.byteLength / bytes / size, normalized)
    if (name === 'index') geometry.setIndex(of(array instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, 1))
    else if (name === 'normal' && array instanceof Uint32Array) geometry.setAttribute(name, of(gl.INT_2_10_10_10_REV, 4, 1, true))
    else if (name === 'color' && array instanceof Uint16Array) {
      // For three.js a colour with four numbers is transparent, so it gets three of the four. It takes the kind of the numbers from an array.
      const four = Object.assign(of(gl.HALF_FLOAT, 4), { stride: 4, array: new Uint16Array(0) })
      geometry.setAttribute(name, new THREE.InterleavedBufferAttribute(four, 3, 0))
      geometry.setAttribute('wet', new THREE.InterleavedBufferAttribute(four, 1, 3))
    } else geometry.setAttribute(name, of(gl.FLOAT, PACKED_SIZE[name]))
  }

  /** Call instead of `geometry.dispose()`. three.js does not know the buffers of a mesh that was not drawn. */
  dispose() {
    const { gl, geometry } = this
    geometry.dispose()
    for (const { buffer } of [...Object.values(geometry.attributes).map((a) => a.data ?? a), geometry.index ?? {}, this]) if (buffer) gl.deleteBuffer(buffer)
  }
}
