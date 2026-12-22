import * as THREE from 'three'
import { rng } from '../random.js'
import { PeopleRenderer } from './PeopleRenderer.js'
import { Cast } from './cast.js'
import { loadCharacters } from './characters.js'
import { Crowd } from './crowd.js'
import { PathPool } from './paths.js'

const nextFrame = () => new Promise(requestAnimationFrame)
/** More than the pool and the square have together. */
const CAPACITY = 300

async function loadPaths() {
  const response = await fetch('./paths.json')
  if (!response.ok) throw new Error(`paths.json is missing (${response.status})`)
  return response.json()
}

/** The shaders for the screen and for a render target differ, and the city is drawn into a target. */
function compile(renderer, group, camera, scene) {
  const target = new THREE.WebGLRenderTarget(1, 1)
  renderer.setRenderTarget(target)
  const compiled = renderer.compileAsync(group, camera, scene)
  renderer.setRenderTarget(null)
  target.dispose()
  return compiled
}

/**
 * The driver finishes a shader at its first draw, which takes some tens of milliseconds.
 * Each kind of material is drawn once in its own frame, with matrices of zero size.
 */
async function warmUp(meshes) {
  for (const mesh of meshes) {
    Object.assign(mesh, { count: 1, visible: true })
    await nextFrame()
    mesh.visible = false
    await nextFrame()
  }
}

async function uploadTextures(renderer, { bones, material }, uploaded) {
  const { clothes, clothesNormals } = material.userData.shared
  for (const texture of [bones, material.map, material.normalMap, clothes, clothesNormals]) {
    if (uploaded.has(texture)) continue
    uploaded.add(texture)
    renderer.initTexture(texture)
    await nextFrame()
  }
}

/**
 * Loads people in small steps between the frames of the city. The result comes when the first
 * characters are there. `complete` tells when the rest has followed.
 */
export async function loadPeople({ renderer, scene, camera, field, city, square }) {
  const [paths, { characters, first, arrivals }] = await Promise.all([loadPaths(), loadCharacters(field, { pause: nextFrame })])
  const group = new THREE.Group()
  const drawing = new PeopleRenderer(group, { capacity: CAPACITY })
  const uploaded = new Set()
  const receive = async (count = Infinity) => {
    for (let i = 0; i < count; i++) {
      const { value: character, done } = await arrivals.next()
      if (done) return
      await uploadTextures(renderer, character, uploaded)
      const meshes = drawing.add(character)
      if (i === 0 && !scene.children.includes(group)) {
        await compile(renderer, group, camera, scene)
        scene.add(group)
        await warmUp([meshes[0], drawing.contacts])
      }
    }
  }
  await receive(first)

  const { walk } = city.terrain
  const cast = new Cast(characters, rng(77))
  const visitors = new Crowd({ vendors: square.vendors, colliders: square.colliders, ground: city.terrain.ground, walk, ice: square.iceLevel }, cast)
  await nextFrame()
  const pool = new PathPool({ paths, walk, cast })
  await nextFrame()

  const people = {
    visitors,
    pool,
    drawing,
    characters,
    cast,
    update(t, dt, player) {
      const sees = (x, y, z) => drawing.sees(x, y, z)
      visitors.update(t, dt, player)
      pool.update(dt, player, sees, visitors.people)
      cast.people = [...visitors.people, ...pool.people]
      if (pool.jumped) cast.settle()
      else cast.update(player, sees)
      drawing.update(square.sight.people ? cast.people : pool.people, camera)
    },
  }
  // A missing file leaves some people invisible, but the others stay.
  people.complete = receive().catch((error) => console.warn('Some people are missing:', error))
  return people
}
