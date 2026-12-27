import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { describe, unpacked } from '../../people/characters.js'
import { bakeClips, boneTexture } from '../../people/clips.js'
import { pivotOf } from '../../people/gaze.js'
import { short } from '../../people/moves/Rig.js'
import { movesFrom } from '../../people/moves/index.js'
import { Sewing, mix, smooth } from './Sewing.js'
import { Body } from './body.js'
import { FIGURES } from './figures/builds.js'
import { loadFigure } from './figures/load.js'
import { dyesOf, figureMaterial, handless } from './figures/material.js'
import { FOLK, SHAPES } from './folk/index.js'
import { Head } from './head.js'
import { feltMaterial } from './material.js'
import { BUILDS, parentsOf, softPoses } from './proportions.js'

const LEVELS = [0, 1, 2]
/** Single fibres of a figure beside the player. */
const FUZZ = 1000
/** Half width, half height and half depth of a head, in metres. */
const SKULLS = { adult: [0.285, 0.258, 0.265], child: [0.255, 0.235, 0.24], bear: [0.305, 0.265, 0.28] }

/** From these distances a figure has fewer stitches, in metres. The best model has 13,000 triangles, four times as many as the second one. */
const STEPS = [10, 40]
/** A figure from Blender has more triangles, and its single fibres end here. */
const NEAR_STEPS = [8, STEPS[1]]

/** Short legs take quicker steps. */
const HASTE = 1.3
/** Who sells and who skates in the crowd. */
const ROLES = { serve: ['m6', 'w9', 'w4', 'w8', 'm7'], skate: ['m8', 'w6', 'm7', 'm12', 'w3', 'w10', 'm1', 'c5', 'c1', 'c2', 'c7'] }
const SANTA = 'm3'

export const buildOf = ({ id, age }) => (id === 'm7' ? 'bear' : age === 'child' ? 'child' : 'adult')

/** Rings of the coat for a build: the outline that the hands avoid, closed around the neck. */
function formOf({ girth, head }, { hem: edge = 1, belly = 1 } = {}) {
  const neck = head - 0.04
  const low = girth[1][0] * 0.9
  const rings = girth.filter(([y]) => y > low + 0.05 && y < neck - 0.02).map(([y, w, d]) => [y, w, d, 0])
  const [, w, d] = girth[1]
  // The collar goes up into the head, so there is no gap when the head turns.
  return [[low, w * 0.97, d * 0.97, 0], ...rings, [neck + 0.01, girth[4][1] * 0.7, girth[4][2] * 0.7, 0], [neck + 0.1, girth[4][1] * 0.6, girth[4][2] * 0.6, 0]].map(([y, x, z, ahead], i, all) => {
    // A pear, an apple or a stick, but the shoulders stay where the arms are.
    const by = mix(1, y < 0.5 * all.at(-1)[0] ? edge : belly, smooth(0.86 * neck, 0.7 * neck, y))
    return [y, x * by, z * by, ahead]
  })
}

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

/** The three levels of one figure. `joints` are the places of the bones by name. */
export function sewFigure(id, names, joints, build, cup) {
  const make = FOLK[id]
  return LEVELS.map((level) => {
    const sew = new Sewing(names, level)
    const body = new Body(joints, formOf(BUILDS[build], SHAPES[id]))
    const head = new Head(new THREE.Vector3(0, BUILDS[build].skull, 0), SKULLS[build].map((r, i) => r * (SHAPES[id]?.head?.[i] ?? 1)))
    make({ sew, body, head })
    if (cup) body.mug(sew, cup)
    sew.fuzz(FUZZ)
    return sew.build()
  })
}

/**
 * Has the same result as loadCharacters() of people/, but all characters are figures of felt and wool. They keep the numbers, the clips and the
 * acts of the real people, so all other code can use them. Those in figures/builds.js come from Blender, but not with `plain`. Of the files of the people only the clips and one skeleton for each set of clips are fetched.
 */
export async function loadFolk(field, { folder = './people/', pause = () => {}, tallest, plain = false } = {}) {
  const read = async (file, as = 'arrayBuffer') => {
    const response = await fetch(folder + file)
    if (!response.ok) throw new Error(`${folder}${file} is missing (${response.status})`)
    return response[as]()
  }
  const { characters: entries } = await read('manifest.json', 'json')
  const characters = entries.map((entry) => ({
    ...describe(entry), isFelt: true, steps: STEPS, haste: HASTE, isAlone: entry.id === SANTA,
    roles: Object.keys(ROLES).filter((role) => ROLES[role].includes(entry.id)),
  }))
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const parse = async (file) => loader.parseAsync(await unpacked(await read(file)), folder)
  const recordings = new Map()
  const rigs = new Map()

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
    const bake = await bakeClips(scene, bones, rest.map((m) => m.clone().invert()), played, { pause, tallest })
    const names = bones.map((b) => short(b.name))
    return { bake, names, rest, parents: parentsOf(names, bones), eye: character.eye }
  }

  // Without its file a figure is sewn here, like all others.
  const figures = Object.fromEntries(Object.keys(plain ? {} : FIGURES).map((id) => [id, loadFigure(id).catch((error) => console.warn(error.message))]))

  const rigFor = async (character) => {
    const own = !plain && FIGURES[character.id]
    const build = own ? character.id : buildOf(character)
    const sizes = own || BUILDS[build]
    const key = `${character.animations}|${build}`
    if (rigs.has(key)) return rigs.get(key)
    if (!recordings.has(character.animations)) recordings.set(character.animations, await record(character))
    const recording = recordings.get(character.animations)
    const work = softPoses(recording.bake, recording, sizes, recording.eye)
    let step = work.next()
    for (; !step.done; step = work.next()) await pause()
    const { bake, rest, joints, strides } = step.value
    const skeleton = { names: recording.names, rest }
    skeleton.pivot = pivotOf(skeleton)
    const rig = { build, bake, strides, skeleton, joints: Object.fromEntries(recording.names.map((name, i) => [name, joints[i]])), cup: cupIn(bake, recording.names.indexOf('RHand')), sizes, texture: boneTexture(own ? handless(bake) : bake) }
    rigs.set(key, rig)
    return rig
  }

  async function* arrivals() {
    for (const character of characters) {
      const { build, sizes, bake, strides, skeleton, joints, cup, texture } = await rigFor(character)
      await pause()
      for (const [name, clip] of Object.entries(character.clips)) {
        Object.assign(clip, bake.clips[name])
        if (clip.speed) clip.speed *= strides[name]
      }
      const figure = figures[character.id] && await figures[character.id]
      const { levels, material } = figure
        ? { levels: figure.levels, material: figureMaterial(field, { ...figure, bones: texture, pivot: skeleton.pivot, dyes: dyesOf(sizes.dyes), wardrobe: new THREE.Vector4(...(sizes.hats ?? [0, 1]), ...(sizes.necks ?? [0, 1])) }) }
        : { levels: sewFigure(character.id, skeleton.names, joints, buildOf(character), cup), material: feltMaterial(field, { bones: texture, pivot: skeleton.pivot }) }
      if (figure) Object.assign(character, { steps: NEAR_STEPS, hasApron: sizes.hasApron })
      yield Object.assign(character, { eye: sizes.skull, cup, skeleton, bake, bones: texture, material, levels })
    }
    recordings.clear()
  }
  return { characters, first: 16, arrivals: arrivals(), twins: new Map() }
}
