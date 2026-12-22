import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { loadCharacters } from '../src/people/characters.js'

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
