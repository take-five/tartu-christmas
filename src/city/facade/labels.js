// One small picture has all painted text: general words for shops and the digits of house numbers.
// No real shop names are used.
export const WORDS = ['KOHVIK', 'RAAMATUD', 'PAGAR', 'APTEEK', 'LILLED', 'RESTORAN', 'KELLAD', 'JUUKSUR', 'KINGAD', 'GALERII', 'VEIN', 'KINGITUSED']
export const GLYPHS = [...'0123456789ABCDEFGHabcde/']
export const SHEET = { width: 1024, height: 512, row: 64, columns: 2, glyph: 40 }
/** The paint material reads the text sheet where v is above this value. Metres do not reach it. */
export const TEXT_V = 1000

const cellOfWord = (word) => {
  const i = WORDS.indexOf(word)
  return { x: (i % 2) * 512, y: (i >> 1) * SHEET.row, w: 512 }
}
const cellOfGlyph = (glyph) => ({ x: GLYPHS.indexOf(glyph) * SHEET.glyph, y: 6 * SHEET.row, w: SHEET.glyph })

function cell(builder, wall, { x, y, w }, s, y0, width, height, d, colour) {
  const { at, n } = wall
  // `s` grows to the left for a person who looks at the wall.
  const [u0, u1] = [x / SHEET.width, (x + w) / SHEET.width]
  const [v0, v1] = [TEXT_V + 1 - (y + SHEET.row) / SHEET.height, TEXT_V + 1 - y / SHEET.height]
  builder.poly([at(s, y0, d), at(s + width, y0, d), at(s + width, y0 + height, d), at(s, y0 + height, d)], [n[0], 0, n[1]], colour,
    [[u1, v0], [u0, v0], [u0, v1], [u1, v1]])
}

/** A word on a board of the same colour. `s` is its middle. */
export function word(builder, wall, text, s, y, height, d, colour) {
  const width = height * 8
  cell(builder, wall, cellOfWord(text), s - width / 2, y, width, height, d, colour)
}

/** Blue plate with white digits, as on the houses of Tartu. */
export function numberPlate(builder, wall, number, s, y, blue) {
  const glyphs = [...number].filter((g) => GLYPHS.includes(g)).slice(0, 5)
  if (!glyphs.length) return
  const w = 0.105
  const half = (glyphs.length * w) / 2
  builder.box(wall, s - half - 0.05, s + half + 0.05, y, y + 0.25, 0, 0.02, blue)
  glyphs.forEach((g, i) => cell(builder, wall, cellOfGlyph(g), s + half - (i + 1) * w, y + 0.035, w, 0.18, 0.024, blue))
}

export function drawLabels(context) {
  Object.assign(context, { fillStyle: '#fff', textAlign: 'center', textBaseline: 'middle' })
  WORDS.forEach((text, i) => {
    const { x, y, w } = cellOfWord(text)
    context.font = i % 3 ? '600 44px Georgia, serif' : '600 42px Helvetica, Arial, sans-serif'
    context.letterSpacing = '6px'
    context.fillText(text, x + w / 2, y + SHEET.row / 2 + 2, w - 16)
  })
  context.font = 'bold 60px Helvetica, Arial, sans-serif'
  context.letterSpacing = '0px'
  GLYPHS.forEach((g) => {
    const { x, y, w } = cellOfGlyph(g)
    context.fillText(g, x + w / 2, y + SHEET.row / 2 + 4, w - 4)
  })
}
