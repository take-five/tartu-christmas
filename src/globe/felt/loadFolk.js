import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { describe, unpacked } from '../../people/characters.js'
import { bakeClips, boneTexture } from '../../people/clips.js'
import { pivotOf } from '../../people/gaze.js'
import { short } from '../../people/moves/Rig.js'
import { movesFrom } from '../../people/moves/index.js'
import { VIOLINIST } from '../../people/musicGestures.js'
import { SINGERS } from './choir/gestures.js'
import { FIGURES } from './figures/builds.js'
import { castOf } from './figures/casting.js'
import { loadFigure } from './figures/load.js'
import { dyesOf, figureMaterial, handless } from './figures/material.js'
import { ROWS, withPlays } from './playing.js'
import { parentsOf, softPoses, softRest } from './proportions.js'

/** From these distances a figure has fewer stitches, in metres. Its single fibres end at the first one. */
const STEPS = [8, 40]
/** Short legs take quicker steps. */
const HASTE = 1.3
/** The town of felt has a choir at the town hall, and the city has a brass quartet there. */
const MUSIC = { ...VIOLINIST, ...SINGERS }
/** Its clips are for all figures with the clips of the men. */
const MAN = 'm1'

/** The directions up and ahead of a hand that drinks, in the frame of its bone. */
function cupIn({ data, width, clips }, hand) {
  const name = Object.keys(clips).find((clip) => clip.startsWith('drink'))
  if (!name) return null
  const { row, frames } = clips[name]
  const k = ((row + Math.round(frames / 2)) * width + hand * 3) * 4
  // The rows of a turned bone are the directions of the world for it.
  const [up, ahead] = [1, 2].map((r) => new THREE.Vector3(...[0, 1, 2].map((c) => THREE.DataUtils.fromHalfFloat(data[k + r * 4 + c]))).normalize())
  return { up, ahead }
}

/** The poses of some clips only. */
function cropped({ data, width, clips }, only) {
  const wide = width * 4
  const kept = Object.entries(clips).filter(([name]) => only.test(name))
  const height = kept.reduce((sum, [, { frames }]) => sum + frames + 1, 0)
  const out = new Uint16Array(height * wide)
  let row = 0
  const index = {}
  for (const [name, clip] of kept) {
    out.set(data.subarray(clip.row * wide, (clip.row + clip.frames + 1) * wide), row * wide)
    index[name] = { ...clip, row }
    row += clip.frames + 1
  }
  return { data: out, width, height, clips: index }
}

/** The same mesh for another crowd: the numbers of the copies are set on the geometry, so each crowd needs its own one. The points stay shared. */
function sameMesh(geometry) {
  const copy = new THREE.BufferGeometry().setIndex(geometry.index)
  for (const [name, attribute] of Object.entries(geometry.attributes)) copy.setAttribute(name, attribute)
  return copy
}

/**
 * Has the same result as loadCharacters() of people/, but all characters are figures of felt and wool, see figures/casting.js. They keep the numbers, the clips and the
 * acts of the real people, so all other code can use them. Of the files of the people only the clips and one skeleton for each set of clips are fetched.
 * Characters with the same figure and the same clips have the same `levels`, so PeopleRenderer.js draws them together.
 */
export async function loadFolk(field, { folder = './people/', pause = () => {}, tallest } = {}) {
  const read = async (file, as = 'arrayBuffer') => {
    const response = await fetch(folder + file)
    if (!response.ok) throw new Error(`${folder}${file} is missing (${response.status})`)
    return response[as]()
  }
  const { characters: entries } = await read('manifest.json', 'json')
  const man = entries.find(({ id }) => id === MAN)
  const characters = entries.map((entry) => ({ ...describe(castOf(entry, man), MUSIC), isFelt: true, steps: STEPS, haste: HASTE }))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const parse = async (file) => loader.parseAsync(await unpacked(await read(file)), folder)
  const [recordings, rigs, bodies] = [new Map(), new Map(), new Map()]

  /** The poses of real people for one set of clips. */
  const record = async (character) => {
    const [{ scene }, { animations }] = await Promise.all([character.file, character.animations].map(parse))
    scene.updateMatrixWorld(true)
    let bones
    scene.traverse((o) => { if (o.isSkinnedMesh) bones ??= o.skeleton.bones })
    const rest = bones.map((b) => b.matrixWorld.clone())
    const held = character.held.map((move) => {
      const base = animations.find(({ name }) => name === move.base)
      return { ...move, base, duration: base.duration * (move.cycles ?? 1) }
    })
    const moves = [...movesFrom(animations, character), ...held]
    const played = [...animations.filter(({ name }) => character.clips[name] && !moves.some((move) => move.name === name)), ...moves]
    const bake = await bakeClips(scene, bones, rest.map((m) => m.clone().invert()), played, { pause, tallest: tallest && tallest - ROWS })
    const names = bones.map((b) => short(b.name))
    return { bake, names, rest, parents: parentsOf(names, bones), eye: character.eye }
  }
  const recorded = async (animations) => {
    if (!recordings.has(animations)) recordings.set(animations, await record(characters.find((c) => c.animations === animations && !c.only)))
    return recordings.get(animations)
  }

  // An ad blocker can stop a file. Then another figure takes the place of the missing one.
  const figures = Object.fromEntries(Object.keys(FIGURES).map((name) => [name, loadFigure(name).catch((error) => console.warn(error.message))]))
  const figureOf = async (name) => {
    for (const other of [name, ...Object.keys(FIGURES)]) {
      const figure = await figures[other]
      if (figure) return { figure, ...FIGURES[other] }
    }
    throw new Error('No figure of felt could be loaded')
  }

  const rigFor = async ({ animations, only }, { build, clips: home }) => {
    const key = [animations, only ?? ''].join()
    if (!rigs.has(build)) rigs.set(build, new Map())
    if (rigs.get(build).has(key)) return rigs.get(build).get(key)
    const recording = await recorded(animations)
    const { names, parents, rest: real } = await recorded(home)
    // The mesh was made around these joints. The arms and the feet of another recording have other lengths.
    const { joints: made } = softRest(names, parents, real, build)
    const work = softPoses(only ? { ...recording.bake, ...cropped(recording.bake, only) } : recording.bake, recording, build, recording.eye, made)
    let step = work.next()
    for (; !step.done; step = work.next()) await pause()
    const { bake, rest, joints, strides } = only ? step.value : withPlays(step.value, recording, build, animations)
    const skeleton = { names, rest }
    skeleton.pivot = pivotOf(skeleton)
    const rig = { bake, strides, skeleton, joints: Object.fromEntries(names.map((name, i) => [name, joints[i]])), cup: cupIn(bake, names.indexOf('RHand')), texture: boneTexture(handless(bake)) }
    rigs.get(build).set(key, rig)
    return rig
  }

  /** What all characters with one figure and one set of clips share. */
  const bodyFor = async (character) => {
    const key = [character.figure, character.animations, character.only ?? ''].join()
    if (!bodies.has(key)) {
      const { figure, ...sizes } = await figureOf(character.figure)
      const rig = await rigFor(character, sizes)
      const { texture: bones, skeleton, bake, cup } = rig
      const wardrobe = new THREE.Vector4(...(sizes.hats ?? [0, 1]), ...(sizes.necks ?? [0, 1]))
      const material = figureMaterial(field, { ...figure, bones, pivot: skeleton.pivot, dyes: dyesOf(character.dyes ?? sizes.dyes), wardrobe })
      bodies.set(key, { rig, body: { eye: sizes.build.skull, hasApron: sizes.hasApron, cup, skeleton, bake, bones, material, levels: figure.levels.map(sameMesh) } })
    }
    return bodies.get(key)
  }

  async function* arrivals() {
    for (const character of characters) {
      const { rig, body } = await bodyFor(character)
      await pause()
      for (const [name, clip] of Object.entries(character.clips)) {
        if (!rig.bake.clips[name]) {
          delete character.clips[name]
          continue
        }
        Object.assign(clip, rig.bake.clips[name])
        if (clip.speed) clip.speed *= rig.strides[name]
      }
      for (const [name, clip] of Object.entries(rig.bake.clips)) if (name.startsWith('play-')) character.clips[name] = { ...clip }
      yield Object.assign(character, body)
    }
    recordings.clear()
  }
  return { characters, first: 16, arrivals: arrivals(), twins: new Map() }
}
