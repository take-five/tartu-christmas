// The name of the brewery as it is written over its gate. We traced the middle of each stroke by eye from a photo.
// A stroke is a list of [x, y, thickness] in shares of the width, and `y` is 0 at the lowest place.
const PHOTO = [
  [[130, 668, 36], [120, 698, 30], [160, 700, 22], [200, 650, 24], [330, 540, 30], [480, 420, 45], [640, 280, 36], [800, 155, 20]],
  [[800, 155, 20], [720, 290, 50], [600, 440, 70], [500, 580, 70], [430, 662, 60]],
  [[490, 485, 30], [620, 412, 45], [820, 330, 40], [960, 230, 40], [1025, 175, 50], [1010, 150, 40], [930, 215, 36], [830, 340, 50], [710, 510, 56], [600, 595, 56], [530, 640, 46]],
  [[690, 540, 50], [735, 600, 60], [800, 612, 40], [890, 585, 34]],
  [[925, 490, 20], [990, 440, 32], [1000, 395, 36], [950, 405, 50], [890, 500, 60], [920, 575, 60], [1000, 595, 40], [1100, 560, 30]],
  [[1330, 290, 50], [1400, 290, 24], [1480, 180, 36], [1470, 108, 40], [1400, 105, 50], [1250, 220, 80], [1150, 380, 100], [1140, 500, 100], [1190, 585, 60], [1280, 565, 46], [1390, 490, 30]],
  [[1320, 310, 30], [1300, 390, 34], [1190, 490, 16]],
  [[1525, 330, 40], [1440, 380, 60], [1410, 470, 60], [1460, 515, 50], [1540, 460, 40], [1580, 370, 36], [1650, 385, 36]],
  [[1850, 260, 36], [1760, 285, 40], [1680, 380, 60], [1650, 480, 60], [1700, 500, 30], [1790, 380, 34], [1860, 250, 36]],
  [[1860, 250, 36], [1760, 440, 66], [1670, 590, 56], [1570, 745, 14]],
  [[70, 830, 30], [150, 815, 60], [600, 730, 46], [1100, 675, 28], [1600, 640, 16], [1870, 618, 8]],
]
const [LEFT, FOOT, WIDTH] = [60, 850, 1820]
const STROKES = PHOTO.map((line) => line.map(([x, y, w]) => [(x - LEFT) / WIDTH, (FOOT - y) / WIDTH, w / WIDTH]))

/** `s` is the left end and `y` the foot of the name. Without `line` it has no stroke below it. */
export function script(builder, wall, { s, y, width, d = 0.05, colour, line: underline = true }) {
  const n = [wall.n[0], 0, wall.n[1]]
  STROKES.slice(0, underline ? undefined : -1).forEach((line, k) => {
    const rims = line.map(([x, h, w], i) => {
      const [a, b] = [line[Math.max(0, i - 1)], line[Math.min(line.length - 1, i + 1)]]
      const l = Math.hypot(b[0] - a[0], b[1] - a[1])
      const [u, v] = [(-(b[1] - a[1]) / l) * (w / 2), ((b[0] - a[0]) / l) * (w / 2)]
      // Strokes that cross lie 1 mm apart, so that they do not share a plane.
      return [[x + u, h + v], [x - u, h - v]].map(([p, q]) => wall.at(s + p * width, y + q * width, d + k * 0.001))
    })
    for (let i = 1; i < rims.length; i++) builder.poly([rims[i - 1][0], rims[i - 1][1], rims[i][1], rims[i][0]], n, colour)
  })
}
