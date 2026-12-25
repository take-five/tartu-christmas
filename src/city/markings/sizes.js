/**
 * Sizes of the Estonian road markings in metres. The numbers and shapes are from regulation 12 of 22.02.2011,
 * § 25 and annex 9 (riigiteataja.ee, version of 21.11.2024). Marking 921 has a gap three times as long as its
 * stroke, and 922 a stroke three times as long as its gap. The evening photo of Turu street shows 1 m and 3 m.
 * The annex gives no numbers for the zebra crossing, so its stripes are measured in the drawing.
 */
const [NARROW, WIDE] = [0.1, 0.2]

/** Lines by their number in the file. `period` 0 is a line without gaps, and `twin` is the distance of two lines. */
export const LINES = {
  solid: { id: 0, code: '911', width: NARROW, on: 0, period: 0 },
  double: { id: 1, code: '913', width: NARROW, on: 0, period: 0, twin: 0.2 },
  short: { id: 2, code: '921', width: NARROW, on: 1, period: 4 },
  long: { id: 3, code: '922', width: NARROW, on: 3, period: 4 },
  wide: { id: 4, code: '924', width: WIDE, on: 1, period: 4 },
}

export const STOP_LINE = 0.4

/** Crossings by their number in the file. `deep` is the size along the street. */
export const CROSSINGS = {
  zebra: { id: 0, code: '945a', deep: 4, on: 0.5, period: 1.2 },
  /** Two rows of strokes at a crossing with lights. */
  strokes: { id: 1, code: '947', deep: 4, on: 1, period: 1.5, row: 0.5 },
  /** Two rows of squares where a cycle path crosses. */
  squares: { id: 2, code: '948', deep: 4, on: 0.5, period: 1, row: 0.5 },
}

/** Bits of an arrow. */
export const TURN = { left: 1, ahead: 2, right: 4 }
/** Length of an arrow. The photo of Turu street shows about 5 m beside strokes of 3 m. */
export const ARROW = 5

/** Parking spaces beside each other, with a line between two of them. `period` is the width of one, and `deep` the length of a line. */
export const BAY = { on: 0.1, period: 2.6, deep: 5 }
