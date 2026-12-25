import test from 'node:test'
import assert from 'node:assert/strict'
import { Upload } from '../../src/tiles/Upload.js'
import { packed } from '../../src/tiles/pack.js'
import { createCard } from './card.js'

const part = () => ({ arrays: { position: Float32Array.from({ length: 300 }, (_, i) => i / 7), win: Float32Array.from({ length: 400 }, (_, i) => i), index: Uint32Array.from({ length: 150 }, (_, i) => i % 100) }, sphere: [1, 2, 3, 4] })

test('a mesh goes to the card in slices, and is complete at the end', () => {
  const card = createCard()
  const upload = new Upload(card, part())
  let slices = 0
  while (!upload.isDone) {
    card.sent = 0
    upload.send(1000)
    assert.ok(card.sent > 0 && card.sent <= 1000, `${card.sent}`)
    assert.ok(card.isFree())
    slices++
  }
  assert.equal(slices, Math.ceil((300 + 400 + 150) * 4 / 1000))
  const { geometry } = upload
  const { arrays } = part()
  for (const [name, { buffer, itemSize, count }] of [...Object.entries(geometry.attributes), ['index', geometry.index]]) {
    assert.deepEqual(new arrays[name].constructor(buffer.bytes.buffer), arrays[name])
    assert.equal(itemSize * count, arrays[name].length)
  }
  assert.deepEqual([geometry.boundingSphere.center.toArray(), geometry.boundingSphere.radius], [[1, 2, 3], 4])
})

test('the card accepts the index for drawing, and the mesh that was drawn last keeps its own', () => {
  const card = createCard()
  const upload = new Upload(card, part())
  while (!upload.isDone) upload.send(1000)
  assert.equal(card.boundObject(), card.drawing)
  assert.equal(card.drawing.index, null)
  card.bindBuffer(card.ELEMENT_ARRAY_BUFFER, upload.geometry.index.buffer)
  assert.throws(() => card.bindBuffer(card.ELEMENT_ARRAY_BUFFER, upload.geometry.attributes.position.buffer))
})

test('a large allowance sends everything at once', () => {
  const upload = new Upload(createCard(), part())
  upload.send(Infinity)
  assert.ok(upload.isDone)
})

test('a mesh that is given up leaves nothing on the card', () => {
  const card = createCard()
  const upload = new Upload(card, part())
  upload.send(1500)
  assert.equal(upload.isDone, false)
  assert.equal(card.live.size, 2)
  upload.dispose()
  assert.equal(card.live.size, 0)
})

test('a packed mesh tells three.js the types of its numbers, and leaves nothing on the card', () => {
  const card = createCard()
  const corners = (size) => new Float32Array(100 * size).fill(0.5)
  const upload = new Upload(card, { arrays: packed('plaster', { position: corners(3), normal: corners(3), color: corners(3), index: new Uint32Array(150) }), sphere: [0, 0, 0, 1] })
  upload.send(Infinity)
  const { attributes: { position, normal, color }, index } = upload.geometry
  const seen = ({ type, itemSize, elementSize, count, normalized }) => [type, itemSize, elementSize, count, normalized]
  assert.deepEqual(seen(position), [card.FLOAT, 3, 4, 100, false])
  assert.deepEqual(seen(normal), [card.INT_2_10_10_10_REV, 4, 1, 100, true])
  assert.deepEqual(seen(index), [card.UNSIGNED_SHORT, 1, 2, 150, false])
  assert.deepEqual([color.itemSize, color.offset, color.count, color.data.type, color.data.stride], [3, 0, 100, card.HALF_FLOAT, 4])
  assert.equal(card.live.size, 4)
  upload.dispose()
  assert.equal(card.live.size, 0)
})
