import { rgb } from '../../geo/MeshBuilder.js'

// One small picture has all painted text: general words for shops, the digits of house numbers and the names of streets.
// No real shop names are used.
export const WORDS = ['KOHVIK', 'RAAMATUD', 'PAGAR', 'APTEEK', 'LILLED', 'RESTORAN', 'KELLAD', 'JUUKSUR', 'KINGAD', 'GALERII', 'VEIN', 'KINGITUSED']
export const GLYPHS = [...'0123456789ABCDEFGHabcde/']
/** A taller sheet has room for more street names. The picture has one byte for each pixel. */
export const SHEET = { width: 2048, height: 1024, row: 64, columns: 4, word: 512, glyph: 40 }
/** The paint material reads the text sheet where v is above this value. Metres do not reach it. */
export const TEXT_V = 1000
/** The paint material writes dark letters on a board that is brighter than this, and light letters on the others. */
export const BRIGHT = 0.4

// Photos show white plates in the old town and dark ones on timber houses.
export const WHITE_PLATE = { board: rgb('#f0f0ec'), rim: rgb('#2a2624') }
export const DARK_PLATE = { board: rgb('#16264d'), rim: rgb('#16264d') }

const FIRST_NAME_ROW = Math.ceil(WORDS.length / SHEET.columns) + 1
const NAME_FONT = '44px Helvetica, Arial, sans-serif'
const NAME_MARGIN = 20
/** Height of a street sign in metres. Its width comes from the text. */
export const NAME_HEIGHT = 0.24

const cellOfWord = (word) => {
  const i = WORDS.indexOf(word)
  return { x: (i % SHEET.columns) * SHEET.word, y: Math.floor(i / SHEET.columns) * SHEET.row, w: SHEET.word }
}
const cellOfGlyph = (glyph) => ({ x: GLYPHS.indexOf(glyph) * SHEET.glyph, y: (FIRST_NAME_ROW - 1) * SHEET.row, w: SHEET.glyph })

// The worker that builds the houses cannot measure text, so the width of a name comes from these shares of the font size.
const NARROW = { i: 0.23, j: 0.23, l: 0.23, '.': 0.28, ' ': 0.28, '-': 0.34, f: 0.28, t: 0.28, r: 0.34, m: 0.84, w: 0.73, M: 0.84, W: 0.95 }
const nameWidth = (text) => {
  const letters = [...text.normalize('NFD')].filter((c) => !/\p{M}/u.test(c))
  return Math.ceil(44 * letters.reduce((sum, c) => sum + (NARROW[c] ?? (c < 'a' ? 0.72 : 0.56)), 0)) + 2 * NAME_MARGIN
}

/** Places street names in rows below the words and the digits. Throws when the sheet is full. */
export function packNames(texts) {
  let [x, y] = [0, FIRST_NAME_ROW * SHEET.row]
  return new Map(texts.map((text) => {
    const w = nameWidth(text)
    if (x + w > SHEET.width) [x, y] = [0, y + SHEET.row]
    if (y + SHEET.row > SHEET.height) throw new Error(`the text sheet has no room for ${text}`)
    const cell = { x, y, w }
    x += w
    return [text, cell]
  }))
}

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

/** A plate with the house number. */
export function numberPlate(builder, wall, number, s, y, { board, rim }) {
  const glyphs = [...number].filter((g) => GLYPHS.includes(g)).slice(0, 5)
  if (!glyphs.length) return
  const w = 0.105
  const half = (glyphs.length * w) / 2
  const [side, frame] = [Math.max(half + 0.05, 0.125), 0.012]
  builder.box(wall, s - side, s + side, y, y + 0.25, 0, 0.02, rim)
  builder.poly([wall.at(s - side + frame, y + frame, 0.022), wall.at(s + side - frame, y + frame, 0.022), wall.at(s + side - frame, y + 0.25 - frame, 0.022), wall.at(s - side + frame, y + 0.25 - frame, 0.022)], [wall.n[0], 0, wall.n[1]], board)
  glyphs.forEach((g, i) => cell(builder, wall, cellOfGlyph(g), s + half - (i + 1) * w, y + 0.035, w, 0.18, 0.026, board))
}

export const signWidth = ({ w }, height = NAME_HEIGHT) => (w / SHEET.row) * height

/** A plate with the name of a street. `name` is its place on the sheet, and `s` is the middle of the plate. */
export function streetSign(builder, wall, name, { s, y, height }, d, { board }) {
  const half = signWidth(name, height) / 2
  builder.box(wall, s - half, s + half, y, y + height, d, d + 0.02, board)
  cell(builder, wall, name, s - half, y, half * 2, height, d + 0.024, board)
}

export function drawLabels(context, names) {
  Object.assign(context, { fillStyle: '#fff', strokeStyle: '#fff', textAlign: 'center', textBaseline: 'middle' })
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
  // A fixed line keeps the letters of all names at one height, also below the dots of Ü.
  Object.assign(context, { font: NAME_FONT, textBaseline: 'alphabetic' })
  for (const [text, { x, y, w }] of names) {
    context.lineWidth = 2.5
    context.strokeRect(x + 4, y + 4, w - 8, SHEET.row - 8)
    context.fillText(text, x + w / 2, y + 47, w - 24)
    // The real letters are a little bolder than this font.
    context.lineWidth = 1
    context.strokeText(text, x + w / 2, y + 47, w - 24)
  }
}
