import { scaled } from '../../../people/musicGestures.js'

const TURN = Math.PI * 2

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

/** The clips of the singers and of the conductor, in the form of VIOLINIST in people/musicGestures.js. */
export const SINGERS = {
  sing: { sex: 'male', shape: (rig, phase, eye) => folder(rig, phase, eye, { look: 0.24, lift: 0, sway: 0.02 }) },
  singUp: { sex: 'male', shape: (rig, phase, eye) => folder(rig, phase, eye, { look: -0.02, lift: 0.015, sway: 0.035 }) },
  singRest: { sex: 'male', shape: folderDown },
  conduct: { sex: 'male', isStill: true, shape: conduct },
}
