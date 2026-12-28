import * as THREE from 'three'
import { FIGURES } from './figures/builds.js'
import { elbowOf, swing } from './limb.js'

const { fromHalfFloat, toHalfFloat } = THREE.DataUtils
const FLOATS = 12
const { PI, cos, sin } = Math
const vec = (...p) => new THREE.Vector3(...p)
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t)
/** The middle of a mitten is this far from the wrist, in metres. */
const PALM = 0.08
/** The frames of one of these clips. */
const FRAMES = 24

/** A hand leaves the skin of a drum quickly after a stroke and comes back quickly. 0 is the stroke, at the start and the end of `phase`. */
const lifted = (phase) => sin(PI * (((phase % 1) + 1) % 1)) ** 0.75
/** The bellows are closed at the start of a clip and open in its middle. */
const opened = (phase) => (1 - cos(2 * PI * phase)) / 2
/** The force of somebody who pushes or pulls once: slowly more, and then quickly less. */
export const strained = (phase) => sin(PI * (((phase % 1) + 1) % 1) ** 1.3) ** 2

/** The places of the instruments in the frame of their player: [left, up, ahead], in metres for a figure of size 1. */
export const DRUM = { at: [0, 0.56, 0.74], radius: 0.28, hits: { R: [-0.09, 0.56, 0.68], L: [0.09, 0.56, 0.7] } }
export const TRIANGLE = { hang: 0.215, side: 0.2, hit: [0.118, 0.785, 0.35] }

/**
 * The movements of musicians, by the figure that plays: hands(phase) gives the places of the mittens, `nod` and `sway` are the turns of the head and of the body
 * in radians, and `lean` ahead and `twist` are optional. A scene chooses the phase of a clip from the beat of its music, so the strokes come with the notes.
 * - drum: two strokes. The right hand strikes at 0 and the left one at a half.
 * - concertina: the bellows open and close once.
 * - triangle: one stroke with the right hand at 0. The triangle hangs from the left one.
 *
 * The others are for the bear in the porch, see path/toys/Porch.js. The posts are beside his belly, and his hands are before them.
 * - held: he holds the rope and breathes.
 * - wriggle: he turns to both sides once, and his arms go up and down.
 * - push: his hands are at the posts, and he pushes once. The strongest moment is at a half.
 * - pop: his arms are in the air.
 * - heave: a helper pulls the rope once, with the strongest moment at a half.
 */
export const PLAYS = {
  drum: {
    figure: 'bear',
    hands: (t) => ({ R: mix([-0.2, 0.67, 0.42], [-0.25, 0.86, 0.4], lifted(t)), L: mix([0.2, 0.67, 0.42], [0.25, 0.86, 0.4], lifted(t + 0.5)) }),
    nod: (t) => 0.16 - 0.12 * lifted(2 * t),
    sway: (t) => 0.07 * sin(2 * PI * t),
  },
  concertina: {
    figure: 'fox',
    hands: (t) => { const [wide, high] = [0.135 + 0.13 * opened(t), 0.69 + 0.035 * opened(t)]; return { L: [wide, high, 0.36], R: [-wide, high, 0.36] } },
    nod: (t) => 0.1 - 0.14 * opened(t),
    sway: (t) => 0.08 * sin(2 * PI * t),
  },
  triangle: {
    figure: 'townswoman',
    hands: (t) => ({ L: [0.18, 1.0 + 0.012 * sin(2 * PI * t), 0.34], R: mix([-0.07, 0.8, 0.36], [-0.21, 0.88, 0.31], lifted(t)) }),
    nod: (t) => 0.06 + 0.05 * cos(2 * PI * t),
    sway: (t) => 0.06 * cos(2 * PI * t),
  },
  held: {
    figure: 'bear',
    hands: (t) => ({ L: [0.08, 0.79 + 0.01 * sin(2 * PI * t), 0.45], R: [-0.08, 0.74 + 0.01 * sin(2 * PI * t), 0.44] }),
    nod: (t) => 0.12 + 0.03 * sin(2 * PI * t),
    sway: () => 0,
  },
  wriggle: {
    figure: 'bear',
    hands: (t) => ({ L: [0.38, 0.86 + 0.24 * sin(2 * PI * t), 0.34], R: [-0.38, 0.86 - 0.24 * sin(2 * PI * t), 0.34] }),
    nod: (t) => -0.05 + 0.08 * cos(4 * PI * t),
    sway: (t) => 0.13 * sin(2 * PI * t),
    twist: (t) => 0.2 * cos(2 * PI * t),
  },
  push: {
    figure: 'bear',
    hands: () => ({ L: [0.46, 0.74, 0.2], R: [-0.46, 0.74, 0.2] }),
    nod: (t) => -0.16 + 0.3 * strained(t),
    sway: () => 0,
    lean: (t) => -0.05 + 0.27 * strained(t),
  },
  pop: {
    figure: 'bear',
    hands: (t) => ({ L: [0.4, 1.12 + 0.05 * sin(4 * PI * t), 0.24], R: [-0.4, 1.12 - 0.05 * sin(4 * PI * t), 0.24] }),
    nod: () => -0.18,
    sway: (t) => 0.05 * sin(2 * PI * t),
    lean: () => 0.08,
  },
  heave: {
    figure: 'helper',
    hands: (t) => ({ L: [0.05, 0.5, 0.4 - 0.05 * strained(t)], R: [-0.05, 0.46, 0.36 - 0.05 * strained(t)] }),
    nod: (t) => -0.2 * strained(t),
    sway: () => 0,
    lean: (t) => 0.1 - 0.2 * strained(t),
  },
}
const played = Object.values(PLAYS).map(({ figure }) => FIGURES[figure])
/** The rows that these clips add to the largest texture of poses. */
export const ROWS = (FRAMES + 1) * Math.max(...played.map((one) => played.filter(({ build, clips }) => build === one.build && clips === one.clips).length))

/** The place of the middle of a mitten in the rest pose. */
export const palmOf = ({ names, rest }, side) => {
  const [elbow, wrist] = ['Forearm', 'Hand'].map((name) => vec().setFromMatrixPosition(rest[names.indexOf(side + name)]))
  return wrist.clone().add(wrist.clone().sub(elbow).setLength(PALM))
}

/**
 * Adds the clips `play-<instrument>` to the poses of softPoses() for a figure with this `build` and these `clips`. The hands go to places of the soft body itself,
 * because the hands of a recording would miss a drum by some centimetres. The rest of the body starts from the first way to stand.
 */
export function withPlays(soft, { names, parents }, build, clips) {
  const plays = Object.entries(PLAYS).filter(([, { figure }]) => FIGURES[figure].build === build && FIGURES[figure].clips === clips)
  const { bake: { data, width, height }, joints } = soft
  if (!plays.length || !soft.bake.clips.idle_a) return soft
  const wide = width * 4
  const out = new Uint16Array((height + plays.length * (FRAMES + 1)) * wide)
  out.set(data)
  const index = { ...soft.bake.clips }
  const at = (name) => names.indexOf(name)
  const start = index.idle_a.row * wide
  const pose = names.map((_, b) => {
    const n = Array.from({ length: FLOATS }, (_, j) => fromHalfFloat(data[start + b * FLOATS + j]))
    const turn = new THREE.Matrix3().set(n[0], n[1], n[2], n[4], n[5], n[6], n[8], n[9], n[10])
    return { turn, place: joints[b].clone().applyMatrix3(turn).add(vec(n[3], n[7], n[11])) }
  })
  const below = (top) => names.map((_, b) => { for (let i = b; i >= 0; i = parents[i]) if (i === top) return true; return false })
  const bones = Object.fromEntries(['Spine', 'Neck', 'LUpperArm', 'LForearm', 'RUpperArm', 'RForearm'].map((name) => [name, below(at(name))]))
  // The thighs hang from the spine in the files, but the hips carry them.
  names.forEach((name, b) => { if (/Thigh|Calf|Foot|Toe/.test(name)) bones.Spine[b] = false })
  /** Turns a bone and all bones that hang on it. */
  const turnAll = (now, name, turn) => {
    const pivot = now[at(name)].place.clone()
    now.forEach((bone, b) => {
      if (!bones[name][b]) return
      bone.turn.premultiply(turn)
      bone.place.sub(pivot).applyMatrix3(turn).add(pivot)
    })
  }
  const reach = (now, side, palm) => {
    const [upper, fore, hand] = ['UpperArm', 'Forearm', 'Hand'].map((name) => now[at(side + name)])
    const [long, short] = [fore.place.distanceTo(upper.place), hand.place.distanceTo(fore.place)]
    const elbow = vec()
    let goal = vec(...palm)
    // The mitten goes on in the direction of the forearm, which depends on the place of the wrist.
    for (let i = 0; i < 12; i++) {
      const wrist = goal.clone()
      elbowOf(upper.place, wrist, long, short, vec(side === 'L' ? 0.9 : -0.9, -0.6, -0.3), elbow)
      goal = vec(...palm).sub(wrist.clone().sub(elbow).setLength(PALM))
      if (i === 11) goal = wrist
    }
    turnAll(now, `${side}UpperArm`, swing(fore.place.clone().sub(upper.place), elbow.clone().sub(upper.place)))
    turnAll(now, `${side}Forearm`, swing(hand.place.clone().sub(fore.place), goal.sub(fore.place)))
  }
  const turned = (x, y, z) => new THREE.Matrix3().setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(x, y, z)))
  let row = height
  for (const [instrument, { hands, nod, sway, lean = () => 0, twist = () => 0 }] of plays) {
    index[`play-${instrument}`] = { row, frames: FRAMES, duration: 1 }
    for (let f = 0; f <= FRAMES; f++, row++) {
      const t = f / FRAMES
      const now = pose.map(({ turn, place }) => ({ turn: turn.clone(), place: place.clone() }))
      turnAll(now, 'Spine', turned(lean(t), twist(t), sway(t)))
      turnAll(now, 'Neck', turned(nod(t) - 0.6 * lean(t), -0.7 * twist(t), -0.5 * sway(t)))
      for (const [side, palm] of Object.entries(hands(t))) reach(now, side, palm)
      now.forEach(({ turn, place }, b) => {
        const e = turn.elements
        const q = joints[b].clone().applyMatrix3(turn).sub(place).negate()
        ;[e[0], e[3], e[6], q.x, e[1], e[4], e[7], q.y, e[2], e[5], e[8], q.z].forEach((v, j) => { out[row * wide + b * FLOATS + j] = toHalfFloat(v) })
      })
    }
  }
  return { ...soft, bake: { data: out, width, height: row, clips: index } }
}
