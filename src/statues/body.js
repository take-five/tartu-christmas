// The body and the clothes of a posed person. `body` holds the large shapes and `fine` those that need small cells.
import { Clay, add, mix, sub, unit } from './Clay.js'
import { compose, frame } from './frames.js'

const { sin, abs, max, exp } = Math
const both = (j) => [j.left, j.right]
/** The clay with the coordinates of a part of the body. */
export const on = (clay, part) => new Clay(clay.solids, compose(clay.place, part))
const upright = (origin) => frame(origin, [1, 0, 0, 0, 1, 0, 0, 0, 1], 1)

/** Creases across a sleeve or a trouser leg. They are deepest at the middle joint, at `at` of its length. */
const creases = (deep, length, at = 1, seed = 0) => (t, u, v) => {
  const near = exp(-(((t / length - at) * 2.8) ** 2))
  const slant = t * 62 + u * 48 + v * 26 + seed * 2
  return deep * (0.12 + near) * (sin(slant) + 0.6 * sin(slant * 1.7 + v * 40 + seed)) * (0.5 + 0.5 * sin(v * 30 - u * 22 + seed * 3))
}

export function addLegs(body, j, { wide = 1, cuff = 1, bare = false, crease = 0.0055 } = {}) {
  for (const { s, hip, knee, ankle } of both(j)) {
    if (bare) {
      const back = (t, by) => add(mix(knee, ankle, t), [0, 0, -by])
      body.path([[...add(hip, [0, 0.01, 0]), 0.092], [...mix(hip, knee, 0.45), 0.076], [...mix(hip, knee, 0.85), 0.053], [...knee, 0.05], [...back(0.12, 0.004), 0.046], [...back(0.32, 0.016), 0.054], [...back(0.7, 0.004), 0.037], [...ankle, 0.034]], { k: 0.03 })
      continue
    }
    body.bar(hip, 0.092 * wide, knee, 0.067 * wide, { k: 0.03, grain: creases(crease, 0.44, 1, s) })
    body.bar(knee, 0.066 * wide, add(ankle, unit(sub(ankle, knee)), 0.015), 0.058 * wide * cuff, { k: 0.006, grain: creases(crease, 0.42, 0.05, s + 2) })
    body.bar(mix(knee, ankle, 0.82), 0.058 * wide * cuff, add(ankle, unit(sub(ankle, knee)), 0.02), 0.06 * wide * cuff, { k: 0.004, grain: creases(crease * 1.6, 0.1, 0.4, s + 4) })
  }
  const hips = on(body, j.pelvis)
  hips.ball([0, 0.02, -0.005], bare ? [0.155, 0.11, 0.105] : [0.165 * wide ** 0.4, 0.12, 0.115], { k: 0.04 })
  for (const s of [1, -1]) hips.ball([0.06 * s, -0.03, -0.055], [0.075, 0.085, 0.065], { k: 0.03 })
}

export function addShoes(clay, j, { bare = false, boot = 0 } = {}) {
  for (const { s, ankle, knee, toes } of both(j)) {
    // The sole lies 0.08 below the ankle, square to the shin of a standing leg or flat on the ground.
    const down = unit(add([0, -1, 0], toes, toes[1]))
    const at = (forward, low, side = 0) => add(add(add(ankle, toes, forward), down, low), unit([toes[2], 0, -toes[0]]), side)
    if (bare) {
      clay.path([[...at(-0.035, 0.05), 0.03], [...at(0.06, 0.04), 0.032], [...at(0.12, 0.057), 0.024]], { k: 0.03 })
      for (let i = -2; i < 3; i++) clay.bar(at(0.12, 0.064, i * 0.0155), 0.012, at(0.168 - (i * s + 2) * 0.007, 0.068, i * 0.018), i * s === -2 ? 0.0125 : 0.009, { k: 0.006 })
      clay.bar(ankle, 0.034, at(0, 0.03), 0.036, { k: 0.02 })
      continue
    }
    clay.path([[...at(-0.045, 0.045), 0.036], [...at(0.05, 0.043), 0.039], [...at(0.12, 0.052), 0.036], [...at(0.16, 0.055), 0.028]], { k: 0.012 })
    clay.path([[...at(-0.048, 0.07), 0.034], [...at(0.05, 0.073), 0.034], [...at(0.12, 0.074), 0.035], [...at(0.16, 0.072), 0.026]].map(([x, y, z, r]) => [x, y, z, r * 0.95]), { k: 0.004 })
    clay.bar(ankle, 0.043, at(0.01, 0.035), 0.043, { k: 0.02 })
    if (boot) clay.bar(mix(ankle, knee, boot), 0.064, ankle, 0.047, { k: 0.02, grain: creases(0.004, 0.35, 0.9, s) })
  }
}

/** Naked trunk of a man, a woman or, without muscles, a child. */
export function addTrunk(body, j, { muscle = 1, woman = false, belly = 0 } = {}) {
  const t = on(body, j.spine)
  const top = j.trunk - 0.1
  const w = j.broad / 0.185
  t.loft([[0, -0.16, 0, 0.158 * w, 0.105], [0, -0.02, 0.004 + belly, (woman ? 0.118 : 0.13) * w, 0.092 + belly], [0, 0.13, 0.006 + belly * 0.4, 0.148 * w, 0.104 + belly * 0.5], [0, 0.25, 0.004, 0.166 * w, 0.112], [0, top - 0.01, -0.012, 0.13 * w, 0.075], [0, top + 0.05, -0.016, 0.055, 0.05]], { k: 0.03, round: 0.03 })
  for (const s of [1, -1]) {
    t.bar([0.02 * s, top + 0.045, -0.02], 0.045, [j.broad * 0.86 * s, top - 0.03, -0.014], 0.047, { k: 0.04 })
    if (woman) t.ball([0.066 * s, 0.215, 0.085], [0.058, 0.056, 0.05], { k: 0.025 })
    else if (muscle) {
      t.ball([0.068 * s, 0.255, 0.076], [0.078, 0.05 * muscle, 0.032 * muscle], { turn: [0, 0.25 * s, 0], k: 0.02 })
      t.bar([0.034 * s, 0.17, 0.09], 0.026 * muscle, [0.032 * s, -0.05, 0.078], 0.024, { k: 0.03 })
      t.ball([0.12 * s, 0.17, -0.02], [0.045, 0.12, 0.075], { k: 0.03 })
    }
    if (!woman && muscle) t.bar([0.012 * s, top + 0.02, 0.05], 0.012, [0.13 * s, top + 0.01, 0.036], 0.01, { k: 0.02 })
  }
  if (muscle && !woman) t.bar([0, 0.24, 0.115], 0.003, [0, -0.08, 0.105], 0.004, { op: 'cut', k: 0.02 })
}

export function addArms(body, j, { bare = false, muscle = 1, wide = 1, only } = {}) {
  for (const { s, shoulder, elbow, wrist } of only ? [j[only]] : both(j)) {
    if (bare) {
      body.ball(shoulder, 0.06 * muscle, { k: 0.035 })
      body.path([[...shoulder, 0.05 * muscle], [...mix(shoulder, elbow, 0.45), 0.048 * muscle], [...mix(shoulder, elbow, 0.9), 0.038], [...elbow, 0.037], [...mix(elbow, wrist, 0.25), 0.043 * muscle], [...mix(elbow, wrist, 0.8), 0.028], [...wrist, 0.026]], { k: 0.03 })
      continue
    }
    body.ball(add(shoulder, [-0.008 * s, -0.012, 0]), 0.069 * wide, { k: 0.045 })
    body.bar(add(shoulder, [0, -0.015, 0]), 0.067 * wide, elbow, 0.059 * wide, { k: 0.03, grain: creases(0.006, 0.3, 1, s * 2) })
    body.bar(elbow, 0.059 * wide, wrist, 0.043 * wide, { k: 0.006, grain: creases(0.005, 0.26, 0, s + 5) })
  }
}

/**
 * Jacket from the shoulders to `long` below the hips. `open` is the width of the gap at the hem, and `lapel` the depth of the neck.
 * The skirt of the coat hangs down from the hips in the room, so it stays upright when the chest leans.
 */
export function addJacket(body, fine, j, { long = 0.12, flare = 1, belly = 0, open = 0.02, lapel = 0.24, buttons = 3, folds = 0.02, shirt = true, tie = 'bow', collar = 'turned', waist = 1, twist = 0 } = {}) {
  const t = on(body, j.spine)
  const f = on(fine, j.spine)
  const top = j.trunk - 0.1
  const b = belly
  t.loft([[0, -0.12, 0.004 + b * 0.8, 0.168 * waist, 0.122 + b], [0, 0, 0.004 + b, 0.16 * waist, 0.118 + b], [0, 0.14, 0.005 + b * 0.7, 0.172, 0.124 + b * 0.7], [0, 0.26, 0, 0.188, 0.126], [0, top - 0.02, -0.014, 0.16, 0.09], [0, top + 0.045, -0.02, 0.075, 0.062]], { k: 0.03, round: 0.03, grain: (x, y, z) => 0.004 * sin(y * 50 + x * 25 * (x > 0 ? 1 : -1)) * max(0, 1 - abs(y - 0.02) * 6) })
  for (const s of [1, -1]) t.bar([0.03 * s, top + 0.045, -0.024], 0.048, [j.broad * 0.9 * s, top - 0.026, -0.014], 0.05, { k: 0.045 })
  if (long) {
    const p = on(body, upright(j.pelvis.origin))
    p.loft([[0, -long, 0, 0.2 * flare, 0.162 * flare], [0, -long * 0.4, 0.002, 0.187 * (1 + flare) * 0.5, 0.148 * (1 + flare) * 0.5], [0, 0.06, 0.004 + b * 0.6, 0.168, 0.128 + b * 0.7], [0, 0.16, 0.004 + b * 0.6, 0.15, 0.11 + b * 0.7]], { k: 0.03, round: 0.012, folds: { n: 6, deep: [folds, 0], phase: 1, twist } })
    if (open) p.bar([0, 0.04, 0.16 + b], 0.004, [0, -long - 0.03, 0.2 * flare], open, { op: 'cut', k: 0.012 })
  }
  const front = (y) => 0.128 + b * 0.75 - max(0, y - 0.2) * 0.22
  if (shirt) {
    // The neck of the jacket is cut away, and the shirt shows below it.
    const [low, high] = [top - 0.02 - lapel, top + 0.03]
    for (const clay of [t, f]) clay.path([[0, low, front(low) + 0.018, 0.006], [0, high, front(high) + 0.012, 0.05]], { op: 'cut', k: 0.01 })
    f.path([[0, low - 0.02, front(low) - 0.03, 0.022], [0, top + 0.03, 0.036, 0.05]], { k: 0.005 })
    for (const s of [1, -1]) {
      const [y, z] = [low + lapel * 0.62, front(low + lapel * 0.62)]
      f.strap([0.016 * s, low, front(low) + 0.005], [0.066 * s, y, z - 0.002], 0.02, 0.008, [0.35 * s, 0, 1])
      f.strap([0.068 * s, y, z - 0.004], [0.066 * s, top + 0.03, 0.04], 0.018, 0.009, [0.5 * s, 0.3, 1], { k: 0.01 })
    }
  }
  if (collar) f.path([[0.056, top + 0.045, 0.036, 0.013], [0.068, top + 0.066, -0.02, 0.015], [0.035, top + 0.078, -0.062, 0.016], [-0.035, top + 0.078, -0.062, 0.016], [-0.068, top + 0.066, -0.02, 0.015], [-0.056, top + 0.045, 0.036, 0.013]], { k: 0.014 })
  if (tie === 'bow') {
    for (const s of [1, -1]) f.ball([0.024 * s, top + 0.042, 0.076], [0.024, 0.014, 0.01], { turn: [0, 0, 0.25 * s], k: 0.004 })
    f.ball([0, top + 0.042, 0.082], 0.009, { k: 0.003 })
  } else if (tie === 'long') {
    f.path([[0, top + 0.035, 0.082, 0.014], [0, top + 0.01, 0.088, 0.01], [0, top - lapel * 0.7, front(top - lapel * 0.7) + 0.002, 0.017]], { k: 0.004 })
  }
  for (let i = 0; i < buttons; i++) {
    const y = top - lapel - 0.035 - i * 0.075
    f.ball([0.012, y, front(y) + 0.012], [0.011, 0.011, 0.008], { k: 0.002 })
  }
}

/** Fingers go along `along`, and the palm looks to `palm`. `curl` is 0 for a flat hand and 1 for a fist. */
export function addHand(fine, wrist, side, { along, palm, curl = 0.3, spread = 0, scale = 1 }) {
  const h = fine.along(wrist, add(wrist, along), palm)
  h.place = { ...h.place, scale: h.place.scale * scale }
  h.bar([0, -0.02, 0], 0.028, [0, 0.03, 0], 0.03, { k: 0.02 })
  h.box([0, 0.053, 0], [0.039, 0.042, 0.015], { round: 0.013, k: 0.016 })
  for (let i = 0; i < 4; i++) {
    const x = (i - 1.5) * 0.0195
    const length = [0.066, 0.076, 0.072, 0.056][side > 0 ? i : 3 - i]
    let [p, a] = [[x, 0.088, 0], 0.12 + curl * 0.75]
    for (const [k, part] of [0.45, 0.32, 0.26].entries()) {
      const q = add(p, [Math.sin((i - 1.5) * spread) * length * part, Math.cos(a) * length * part, Math.sin(a) * length * part])
      h.bar(p, 0.0098 - k * 0.0006, q, 0.0092 - k * 0.0008, { k: 0.005 })
      p = q
      a += curl * 1.35
    }
  }
  // The thumb is on the side of the body when the back of the hand looks forward.
  h.path([[-0.026 * side, 0.02, 0.008, 0.0165], [-0.05 * side, 0.052, 0.014 + curl * 0.012, 0.0125], [-0.05 * side + 0.02 * side * curl, 0.088, 0.02 + curl * 0.028, 0.0095]], { k: 0.012 })
}
