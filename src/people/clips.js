import * as THREE from 'three'
import { Rig } from './moves/Rig.js'

/** Steps need every recorded frame. People who stand move slowly, and their recordings have 15 frames per second. The long ones have 10. */
const RATES = { walk: 30, others: 15, long: 10 }
/** Seconds. */
const LONG = 8
/** Seconds. */
const SEAM = 0.4
const NEARLY = 0.1
const FLOATS = 12

/**
 * Samples clips into one texture, so that the vertex shader can pose hundreds of
 * people without a skeleton on the CPU. A row is a frame. Three texels are the
 * top rows of one bone matrix. Each clip has one more row that repeats its start.
 * `pause()` runs between clips and lets the page draw a frame. A clip with `shape` is a move from moves/index.js, and one with `cycles` repeats its base that often.
 * `tallest` is the most rows that the device can hold. With too many frames, all clips get fewer frames per second.
 */
export async function bakeClips(root, bones, inverses, clips, { pause = () => {}, rates = RATES, tallest = Infinity } = {}) {
  const width = bones.length * 3
  const index = {}
  const rows = []
  const rateOf = (clip) => clip.fps ?? (clip.name.startsWith('walk') ? rates.walk : clip.duration > LONG ? rates.long ?? rates.others : rates.others)
  // Each clip can have two more rows: one from rounding and one that repeats its start.
  const share = Math.min(1, (tallest - 2 * clips.length) / clips.reduce((sum, clip) => sum + clip.duration * rateOf(clip), 0))
  for (const clip of clips) {
    const fps = rateOf(clip) * share
    const frames = closeLoop(sample(root, bones, inverses, clip, fps), Math.round(SEAM * fps))
    index[clip.name] = { row: rows.length, frames: frames.length - 1, duration: (frames.length - 1) / fps }
    rows.push(...frames)
    await pause()
  }
  const data = new Uint16Array(rows.length * width * 4)
  rows.forEach((frame, r) => frame.forEach((v, i) => { data[r * width * 4 + i] = THREE.DataUtils.toHalfFloat(v) }))
  return { data, width, height: rows.length, clips: index }
}

export function boneTexture({ data, width, height }) {
  // Linear filtering gives the poses between two frames for free.
  const texture = new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.HalfFloatType)
  texture.minFilter = texture.magFilter = THREE.LinearFilter
  texture.needsUpdate = true
  return texture
}

function sample(root, bones, inverses, clip, fps) {
  const mixer = new THREE.AnimationMixer(root)
  const action = mixer.clipAction(clip.base ?? clip).setLoop(THREE.LoopOnce)
  action.clampWhenFinished = true
  action.play()
  const m = new THREE.Matrix4()
  const rig = clip.shape && new Rig(bones, inverses)
  let recorded = rig?.save()
  const count = Math.round(clip.duration * fps)
  const frames = Array.from({ length: count + 1 }, (_, f) => {
    // The mixer sets only the bones that changed since its last pose, so the changes of a move go away first.
    if (rig) rig.load(recorded)
    mixer.setTime(clip.isStill ? 0 : clip.cycles ? (f / count) * clip.duration % clip.base.duration : Math.min(f / fps, clip.duration))
    root.updateMatrixWorld(true)
    if (rig) {
      recorded = rig.save()
      clip.shape(rig, f / count)
    }
    const frame = new Float32Array(bones.length * FLOATS)
    bones.forEach((bone, b) => {
      const e = m.multiplyMatrices(bone.matrixWorld, inverses[b]).elements
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) frame[b * FLOATS + r * 4 + c] = e[c * 4 + r]
    })
    return frame
  })
  // The next clip starts from an unchanged skeleton.
  rig?.load(recorded)
  mixer.stopAllAction()
  mixer.uncacheRoot(root)
  return frames
}

/**
 * Makes the last frame equal to the first. A walk ends almost where it starts, and
 * the small rest is spread over all frames, because a cut would shorten one step.
 * Recordings of idle people end in another pose. Their end is blended into the start.
 */
function closeLoop(frames, longestSeam) {
  const last = frames.length - 1
  const rest = frames[0].map((v, i) => v - frames[last][i])
  if (rest.every((v) => Math.abs(v) < NEARLY)) return frames.map((frame, f) => frame.map((v, i) => v + (rest[i] * f) / last))
  const seam = Math.min(longestSeam, Math.floor(last / 3))
  const looped = frames.slice(0, last - seam)
  for (let f = 0; f < seam; f++) looped[f] = frames[f].map((v, i) => THREE.MathUtils.lerp(frames[last - seam + f][i], v, f / seam))
  return [...looped, looped[0]]
}
