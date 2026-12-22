import * as THREE from 'three'
import { rng } from '../random.js'
import { PeopleRenderer } from './PeopleRenderer.js'
import { casting } from './cast.js'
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
  const kinds = new Set()
  for (const mesh of meshes) {
    const { type, alphaTest, alphaToCoverage, normalMap } = mesh.material
    const kind = [type, alphaTest > 0, alphaToCoverage, Boolean(normalMap), Boolean(mesh.instanceColor)].join()
    if (kinds.has(kind)) continue
    kinds.add(kind)
    Object.assign(mesh, { count: 1, visible: true })
    await nextFrame()
    mesh.visible = false
    await nextFrame()
  }
}

/** Loads everyone in small steps between the frames of the city. */
export async function loadPeople({ renderer, scene, camera, field, city, square }) {
  const [paths, characters] = await Promise.all([loadPaths(), loadCharacters(field, { pause: nextFrame })])
  const uploaded = new Set()
  for (const { bones, levels } of characters) {
    for (const texture of [bones, ...levels[0].flatMap(({ material }) => [material.map, material.normalMap])]) {
      if (!texture || uploaded.has(texture)) continue
      uploaded.add(texture)
      renderer.initTexture(texture)
      await nextFrame()
    }
  }

  const group = new THREE.Group()
  const drawing = new PeopleRenderer(characters, group, { capacity: CAPACITY })
  const { walk } = city.terrain
  await nextFrame()
  const visitors = new Crowd({ vendors: square.vendors, colliders: square.colliders, ground: city.terrain.ground }, characters)
  await nextFrame()
  const pool = new PathPool({ paths, walk, cast: casting(characters, rng(77)) })
  await nextFrame()
  await compile(renderer, group, camera, scene)
  scene.add(group)
  await warmUp(group.children)

  return {
    visitors,
    pool,
    drawing,
    characters,
    update(t, dt, player) {
      visitors.update(t, dt, player)
      pool.update(dt, player, (x, y, z) => drawing.sees(x, y, z), visitors.people)
      drawing.update(square.sight.people ? [...visitors.people, ...pool.people] : pool.people, camera)
    },
  }
}
