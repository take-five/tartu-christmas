import CELLS from '../../city/facade/shopCells.json' with { type: 'json' }

const COLUMNS = 4
const { rooms } = CELLS
/** The staff in the pictures of the far walls: [picture, left, right, top, bottom, the clear part of the wall beside them], as shares of the picture. */
const STAFF = [
  ['back-cafe', 0.17, 0.31, 0.34, 0.6, -0.14], ['back-bar', 0.7, 0.84, 0.33, 0.62, -0.16], ['back-pub', 0.03, 0.17, 0.3, 0.62, 0.14], ['back-cruffin', 0.47, 0.6, 0.33, 0.59, -0.14],
  ['back-karlova', 0.21, 0.34, 0.33, 0.68, -0.16], ['back-fast', 0.25, 0.39, 0.33, 0.66, 0.15], ['back-fast', 0.7, 0.84, 0.33, 0.66, -0.15], ['back-sushi', 0.46, 0.6, 0.33, 0.6, 0.15],
  ['back-sweets', 0.38, 0.51, 0.33, 0.57, 0.14], ['back-pizza', 0.33, 0.46, 0.3, 0.68, 0.14], ['back-kebab', 0.34, 0.48, 0.3, 0.66, 0.14], ['back-kebab', 0.65, 0.78, 0.3, 0.62, -0.15],
  ['back-wok', 0.28, 0.42, 0.31, 0.63, 0.15], ['back-wok', 0.76, 0.89, 0.34, 0.6, -0.15],
]
/** Pictures of tables with their guests. The nearest cafes have real tables with guests of felt, see windowGuests/. */
const GUESTS = ['seats', 'seats-behind', 'middle-kebab', 'middle-wok']
const [SKIN, COATS, HATS] = [['#eac29c', '#8f5f42', '#e2b58e', '#b98a5c'], ['#2f6a4a', '#b3262f', '#2f4f7a', '#c98a24', '#7a3f6a'], ['#f3e9d6', '#c98a24', '#b3262f', '#3f7a63']]

const cellAt = (i, w, h) => [(i % COLUMNS) * w, Math.floor(i / COLUMNS) * h]

/** A round figure behind a counter, as one sees it from some metres away through a window. */
function paintFigure(c, x, top, bottom, i) {
  const r = (bottom - top) * 0.36
  const y = top + r * 1.25
  const oval = (colour, dx, dy, w, h = w) => {
    c.fillStyle = colour
    c.beginPath()
    c.ellipse(x + dx * r, y + dy * r, w * r, h * r, 0, 0, Math.PI * 2)
    c.fill()
  }
  c.save()
  c.beginPath()
  c.rect(x - r * 2, top - r, r * 4, bottom - top + r)
  c.clip()
  oval(COATS[i % COATS.length], 0, 2, 1.15, 1.3)
  oval(SKIN[i % SKIN.length], 0, 0, 1, 0.92)
  oval(HATS[i % HATS.length], 0, -0.62, 0.86, 0.5)
  oval(HATS[(i + 1) % HATS.length], 0, -1.15, 0.24)
  for (const side of [-1, 1]) {
    oval('#1a1416', side * 0.36, 0, 0.11)
    oval('#d9776a', side * 0.58, 0.3, 0.17)
  }
  oval('#d9685a', 0, 0.18, 0.14)
  c.restore()
}

/** Replaces the real people in the pictures behind the shop windows, because everybody in the snow globe is made of felt. */
export function feltShops({ shop_rooms: { value: texture } }) {
  const { width, height } = texture.image
  const canvas = Object.assign(document.createElement('canvas'), { width, height })
  const c = canvas.getContext('2d')
  c.drawImage(texture.image, 0, 0)
  const [w, h] = [width / COLUMNS, height / (rooms.length / COLUMNS)]
  rooms.forEach((name, i) => { if (GUESTS.includes(name)) c.clearRect(...cellAt(i, w, h), w, h) })
  STAFF.forEach(([name, left, right, top, bottom, aside], i) => {
    const [x, y] = cellAt(rooms.indexOf(name), w, h)
    const box = [(right - left) * w, (bottom - top) * h]
    c.drawImage(texture.image, x + (left + aside) * w, y + top * h, ...box, x + left * w, y + top * h, ...box)
    paintFigure(c, x + ((left + right) / 2) * w, y + top * h, y + bottom * h - 0.04 * h, i)
  })
  texture.image = canvas
  texture.needsUpdate = true
}
