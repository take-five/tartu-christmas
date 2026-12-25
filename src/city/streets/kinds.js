/**
 * The kinds of paving in data/streets. A stone is `stone` metres long and wide, and `joint` is half the width of the gap.
 * `mixed` makes some of the stones grey, and the others keep the colour.
 * `lines` puts a row of brown stones after each group of that many, in both directions.
 * `bond` says how the stones lie: 'across' the street in rows with offset joints, in a 'grid', or in a 'herringbone'.
 * The colours are guesses from photos in daylight, as linear light.
 */
export const PAVING = {
  brown: { colour: [0.118, 0.079, 0.066], stone: [0.2, 0.1], bond: 'across', joint: 0.004 },
  red: { colour: [0.215, 0.09, 0.064], stone: [0.2, 0.1], bond: 'across', joint: 0.004 },
  rose: { colour: [0.158, 0.118, 0.112], stone: [0.2, 0.1], bond: 'across', joint: 0.004 },
  grey: { colour: [0.135, 0.128, 0.122], stone: [0.2, 0.1], bond: 'across', joint: 0.004 },
  herringbone: { colour: [0.135, 0.13, 0.128], stone: [0.2, 0.1], bond: 'herringbone', joint: 0.004 },
  orange: { colour: [0.43, 0.135, 0.07], stone: [0.2, 0.1], bond: 'herringbone', joint: 0.004 },
  setts: { colour: [0.165, 0.128, 0.112], stone: [0.2, 0.14], bond: 'across', joint: 0.01 },
  flags: { colour: [0.2, 0.188, 0.176], stone: [0.6, 0.4], bond: 'grid', joint: 0.006 },
  slabs: { colour: [0.215, 0.215, 0.205], stone: [0.5, 0.5], bond: 'grid', joint: 0.006, lines: 5 },
  oldPath: { colour: [0.225, 0.15, 0.125], stone: [0.95, 0.62], bond: 'across', joint: 0.012, mixed: true },
  cobbles: { colour: [0.15, 0.13, 0.115], stone: [0.19, 0.16], bond: 'across', joint: 0.022, mixed: true },
  granite: { colour: [0.29, 0.28, 0.265], stone: [0.3, 1], bond: 'grid', joint: 0.006 },
  drain: { colour: [0.075, 0.042, 0.028], stone: [0.25, 0.03], bond: 'grid', joint: 0.007 },
  // Soft ground of a playground, in one piece.
  greenRubber: { colour: [0.05, 0.175, 0.115], stone: [1000, 1000], bond: 'grid', joint: 0 },
  blueRubber: { colour: [0.03, 0.15, 0.42], stone: [1000, 1000], bond: 'grid', joint: 0 },
  // It has no stones. A pavement of it is lighter than a road.
  asphalt: { colour: [0.088, 0.087, 0.088], stone: [1000, 1000], bond: 'grid', joint: 0 },
}

export const PAVING_NAMES = Object.keys(PAVING)
