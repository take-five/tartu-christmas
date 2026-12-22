// Sign convention: a negative x rotation swings a limb forwards.
const HIP_HEIGHT = 0.95

export function walk(b, phase, energy = 1) {
  const reach = 0.42 * energy
  for (const [side, shift] of [['L', 0], ['R', Math.PI]]) {
    const p = phase + shift
    b[`thigh${side}`].rotation.x = -Math.sin(p) * reach - 0.03
    b[`shin${side}`].rotation.x = 0.08 + 0.95 * energy * Math.max(0, Math.cos(p + 0.35)) ** 1.6
    b[`arm${side}`].rotation.x = Math.sin(p) * 0.34 * energy
    b[`arm${side}`].rotation.z = side === 'L' ? 0.05 : -0.05
    b[`fore${side}`].rotation.x = -0.28 - 0.16 * Math.max(0, -Math.sin(p))
  }
  b.hips.position.y = HIP_HEIGHT - 0.012 - 0.024 * Math.abs(Math.sin(phase)) * energy
  b.hips.rotation.set(0.03, Math.sin(phase) * -0.07, Math.cos(phase) * 0.022)
  b.spine.rotation.set(0.03, Math.sin(phase) * 0.12, 0)
  b.head.rotation.set(-0.03, Math.sin(phase) * -0.05, 0)
}

/** Standing. `mood` selects what the hands do: 0 idle, 1 cup, 2 talking, 3 looking up, 4 hands in pockets. */
export function stand(b, t, seed, mood) {
  const sway = Math.sin(t * 0.6 + seed * 9)
  b.hips.position.y = HIP_HEIGHT - 0.008
  b.hips.rotation.set(0, sway * 0.03, sway * 0.02)
  b.spine.rotation.set(0.02 + 0.012 * Math.sin(t * 1.6 + seed), sway * 0.04, sway * -0.02)
  b.head.rotation.set(mood === 3 ? -0.42 : 0.03 * Math.sin(t * 0.9 + seed * 4), 0.32 * Math.sin(t * 0.31 + seed * 7), 0)
  b.thighL.rotation.set(-0.03, 0, 0.05 - sway * 0.02)
  b.thighR.rotation.set(0.02, 0, -0.05 - sway * 0.02)
  b.shinL.rotation.x = 0.06
  b.shinR.rotation.x = 0.03
  const arms = {
    0: [[0.03, 0.06], [-0.18, 0], [0.03, -0.06], [-0.2, 0]],
    1: [[-0.35, 0.02], [-1.55 + 0.06 * sway, -0.35], [0.02, -0.06], [-0.25, 0]],
    2: [[-0.3 + 0.14 * Math.sin(t * 2.1 + seed), 0.12], [-1.1 + 0.3 * Math.sin(t * 2.6 + seed * 3), -0.15], [-0.1, -0.08], [-0.7, 0.1]],
    3: [[0.05, 0.05], [-0.25, 0], [0.05, -0.05], [-0.25, 0]],
    4: [[0.2, 0.2], [-0.75, -0.42], [0.2, -0.2], [-0.75, 0.42]],
  }[mood]
  ;['armL', 'foreL', 'armR', 'foreR'].forEach((name, i) => b[name].rotation.set(arms[i][0], 0, arms[i][1]))
}

export function skate(b, phase) {
  const s = Math.sin(phase)
  const push = (v) => Math.max(0, v)
  b.hips.position.y = HIP_HEIGHT - 0.07
  b.hips.rotation.set(0.16, s * 0.12, s * 0.09)
  b.spine.rotation.set(0.24, s * -0.22, s * -0.04)
  b.head.rotation.set(-0.3, s * 0.08, 0)
  b.thighL.rotation.set(-0.42 + 0.72 * push(s), 0, 0.05 + 0.34 * push(s))
  b.shinL.rotation.x = 0.62 - 0.4 * push(s)
  b.thighR.rotation.set(-0.42 + 0.72 * push(-s), 0, -0.05 - 0.34 * push(-s))
  b.shinR.rotation.x = 0.62 - 0.4 * push(-s)
  b.armL.rotation.set(s * 0.6, 0, 0.3)
  b.armR.rotation.set(-s * 0.6, 0, -0.3)
  b.foreL.rotation.x = b.foreR.rotation.x = -0.5
}

/** The two bronze students. */
export function embrace(b, him) {
  b.spine.rotation.x = him ? 0.16 : -0.1
  b.head.rotation.set(him ? 0.34 : -0.36, 0, him ? 0.16 : 0.16)
  if (him) {
    b.armL.rotation.set(-0.95, 0, -0.32)
    b.armR.rotation.set(-0.95, 0, 0.32)
    b.foreL.rotation.set(-0.7, 0, -0.75)
    b.foreR.rotation.set(-0.7, 0, 0.75)
  } else {
    b.armL.rotation.set(-1.85, 0, -0.2)
    b.armR.rotation.set(-1.85, 0, 0.2)
    b.foreL.rotation.set(-0.55, 0, -0.7)
    b.foreR.rotation.set(-0.55, 0, 0.7)
    b.thighR.rotation.x = 0.05
    b.shinR.rotation.x = 0.75
  }
}
