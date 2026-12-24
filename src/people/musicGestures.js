// Poses of people who make music. A place is [left, up, forward] in the frame of the person. Upwards 1 is the height of the eyes,
// and the two other numbers are metres on a grown-up. The stories choose the moment of a clip, so that the hands move with the recording.
const ADULT_EYE = 1.65
const TURN = Math.PI * 2
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k)
const unit = (v) => v.map((c) => c / Math.hypot(...v))
const cross = ([a, b, c], [d, e, f]) => [b * f - c * e, c * d - a * f, a * e - b * d]

/** The way of the violin from the chin to the scroll, and how the strings lean to the right hand. */
const ALONG = unit([Math.sin(0.62), -0.04, Math.cos(0.62)])
const LEAN = 0.24
/**
 * The violin on the left shoulder. `chin` is the end of the body on the shoulder, `neck` the metres from there to the left hand,
 * and `strings` the metres to the bow. `up` leads out of the strings.
 */
export const VIOLIN = {
  chin: [0.075, 0.895, 0.085],
  along: ALONG,
  up: (() => {
    const right = unit(cross(ALONG, [0, 1, 0]))
    const flat = cross(right, ALONG)
    return unit(add(flat.map((v) => v * Math.cos(LEAN)), right, Math.sin(LEAN)))
  })(),
  neck: 0.46,
  strings: 0.215,
  height: 0.062,
}
/** The place of the right hand on the bow, in metres from the strings, at the two ends of a stroke. */
export const STROKE = [0.1, 0.4]

const scaled = ([x, y, z], eye) => [(x * eye) / ADULT_EYE, y * eye, (z * eye) / ADULT_EYE]

/** The first half of the clip leads the bow from the hand to the tip, and the second half leads it back. */
function violin(rig, phase, eye, thanks = 0) {
  const { chin, along, up, neck, strings, height } = VIOLIN
  const from = scaled(chin, eye)
  const share = 1 - Math.abs(2 * phase - 1)
  const away = STROKE[0] + (STROKE[1] - STROKE[0]) * share
  // The bow lies across the strings, so it goes to the right hand at a right angle to them.
  const bow = unit(cross(along, up))
  rig.turn('Spine2', { yaw: 0.05 - 0.05 * share })
  rig.turn('Neck', { yaw: 0.28, pitch: 0.12, roll: -0.1 })
  rig.turn('Head', { yaw: 0.22, pitch: 0.06, roll: -0.12 })
  rig.grip('L', add(from, along, neck), 0.15)
  rig.grip('R', add(add(add(from, along, strings), up, height), bow, away), 1.9)
  if (thanks) {
    rig.turn('Spine1', { pitch: thanks })
    rig.turn('Neck', { pitch: 0.12 })
  }
  rig.root.updateMatrixWorld(true)
}

/** The violin and the bow hang from the hands. */
function violinRest(rig, phase, eye, thanks = 0) {
  rig.grip('L', scaled([0.27, 0.72, 0.24], eye), 0.5)
  rig.grip('R', scaled([-0.29, 0.52, 0.1], eye), 0.5)
  if (thanks) {
    rig.turn('Spine1', { pitch: thanks })
    rig.turn('Neck', { pitch: 0.25 })
  }
  rig.root.updateMatrixWorld(true)
}

/** An open folder in both hands. `look` lowers the head to the notes, and `lift` holds the folder up. */
function folder(rig, phase, eye, { look, lift, sway }) {
  const wave = Math.sin(phase * TURN)
  rig.turn('Spine1', { roll: sway * wave })
  rig.turn('Neck', { pitch: look + 0.07 * Math.sin(phase * TURN * 2), yaw: 0.05 * wave })
  for (const side of ['L', 'R']) rig.grip(side, scaled([side === 'L' ? 0.2 : -0.2, 0.74 + lift, 0.33], eye), 0.7)
  rig.root.updateMatrixWorld(true)
}

/** The closed folder hangs from the left hand. */
function folderDown(rig, phase, eye) {
  rig.grip('L', scaled([0.29, 0.54, 0.1], eye), 0.5)
  rig.root.updateMatrixWorld(true)
}

/** One beat. The hands are lowest at its start, spring up and out, and come back. */
function conduct(rig, phase, eye) {
  const [side, high] = [Math.sin(phase * TURN), (1 - Math.cos(phase * TURN)) / 2]
  rig.turn('Neck', { pitch: 0.05 - 0.08 * high })
  const place = (x) => scaled([x * (0.25 + 0.07 * side + 0.05 * high), 0.76 + 0.1 * high, 0.38 - 0.03 * high], eye)
  rig.hand('L', place(1), 0.9)
  rig.hand('R', place(-1), 0.9)
  rig.root.updateMatrixWorld(true)
}

/** Clips with `isStill` depend only on the moment that a story chooses. The legs and the back of the others keep the recorded motion. */
export const MUSIC = {
  violin: { sex: 'male', isStill: true, shape: violin },
  violinNod: { sex: 'male', isStill: true, shape: (rig, phase, eye) => violin(rig, phase, eye, 0.24) },
  violinRest: { sex: 'male', shape: violinRest },
  violinRestNod: { sex: 'male', shape: (rig, phase, eye) => violinRest(rig, phase, eye, 0.2) },
  sing: { sex: 'male', shape: (rig, phase, eye) => folder(rig, phase, eye, { look: 0.24, lift: 0, sway: 0.02 }) },
  singUp: { sex: 'male', shape: (rig, phase, eye) => folder(rig, phase, eye, { look: -0.02, lift: 0.015, sway: 0.035 }) },
  singRest: { sex: 'male', shape: folderDown },
  conduct: { sex: 'male', isStill: true, shape: conduct },
}
