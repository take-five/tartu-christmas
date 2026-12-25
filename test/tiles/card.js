/**
 * The buffers of a graphics card, without anything that draws. Like WebGL 2, it gives a buffer its type at the first binding, and
 * refuses an index buffer that had another target first. The vertex array object that is bound remembers its index buffer.
 */
export function createCard() {
  let bound = null
  const drawing = { index: null }
  let object = drawing
  const card = {
    COPY_WRITE_BUFFER: 1, STATIC_DRAW: 2, FLOAT: 3, UNSIGNED_INT: 4, ELEMENT_ARRAY_BUFFER: 5, VERTEX_ARRAY_BINDING: 6, UNSIGNED_SHORT: 7, HALF_FLOAT: 8, INT_2_10_10_10_REV: 9,
    live: new Set(),
    sent: 0,
    drawing,
    createBuffer: () => { const buffer = {}; card.live.add(buffer); return buffer },
    deleteBuffer: (buffer) => card.live.delete(buffer),
    getParameter: () => object,
    bindVertexArray: (next) => { object = next ?? {} },
    bindBuffer: (target, buffer) => {
      const isIndex = target === card.ELEMENT_ARRAY_BUFFER
      if (buffer) {
        buffer.type ??= isIndex ? 'index' : 'other'
        if (isIndex && buffer.type !== 'index') throw new Error('INVALID_OPERATION: not an index buffer')
      }
      if (isIndex) object.index = buffer
      else bound = buffer
    },
    bufferData: (_, length) => { bound.bytes = new Uint8Array(length) },
    bufferSubData: (_, at, array, from, count) => {
      const part = array.slice(from, from + count)
      bound.bytes.set(new Uint8Array(part.buffer), at)
      card.sent += part.byteLength
    },
    isFree: () => bound === null,
    boundObject: () => object,
  }
  return card
}
