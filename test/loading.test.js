import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { gzipSync } from 'node:zlib'
import { loadCharacters, unpacked } from '../src/people/characters.js'
import { drawBehindCover, liftCover, pause, warmUp } from '../src/render/loading.js'

test('a missing file of the people is an error that the page can catch', async (t) => {
  const manifest = { characters: [{ id: 'a', file: 'a.glb', animations: 'moves.glb', clips: {} }] }
  const server = createServer((request, response) => {
    const found = request.url === '/people/manifest.json'
    response.writeHead(found ? 200 : 404).end(found ? JSON.stringify(manifest) : '')
  }).listen(0, '127.0.0.1')
  await new Promise((done) => server.once('listening', done))
  t.after(() => server.close())
  const url = `http://127.0.0.1:${server.address().port}`
  await assert.rejects(loadCharacters(null, { folder: `${url}/people/` }), /a\.glb is missing \(404\)/)
  await assert.rejects(loadCharacters(null, { folder: `${url}/nobody/` }), /manifest\.json is missing \(404\)/)
})

test('a packed file is unpacked, and a file that the browser has unpacked stays the same', async () => {
  const file = new TextEncoder().encode('glTF and more')
  for (const sent of [new Uint8Array(gzipSync(file)), file]) assert.deepEqual(new Uint8Array(await unpacked(sent.buffer)), file)
})

// The last test, because the cover does not come back.
test('behind the cover one frame draws all new meshes, and later each one gets its own frame', async (t) => {
  const meshes = ['a', 'b', 'c'].map((name) => ({ name, visible: false, isInstancedMesh: true, count: 0 }))
  const shown = () => meshes.filter((m) => m.visible && m.count === 1).map((m) => m.name).join('')
  let frames = []
  globalThis.requestAnimationFrame = (done) => setTimeout(() => {
    frames.push(shown())
    done()
  })
  t.after(() => delete globalThis.requestAnimationFrame)
  drawBehindCover(() => frames.push(`covered ${shown()}`))
  await pause()
  await warmUp(meshes)
  assert.deepEqual(frames, ['covered abc'])
  assert.equal(shown(), '')
  liftCover()
  frames = []
  await warmUp(meshes)
  await pause()
  assert.deepEqual(frames, ['a', '', 'b', '', 'c', '', ''])
})
