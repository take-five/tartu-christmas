import { rng } from '../random.js'

const [WIDTH, HEIGHT] = [150, 240]
const clamp = (v) => Math.max(0, Math.min(1, v))
/** Lumps of snow at the left edge of the picture: the middle and the size, as shares of its width. */
const LUMPS = [[0, 0.8, 0.6], [0.16, 0.56, 0.36], [0.1, 1.12, 0.34], [0.3, 0.86, 0.26], [0.62, 0.62, 0.06], [0.7, 0.98, 0.045], [0.5, 1.22, 0.055], [0.84, 0.76, 0.03], [0.46, 0.4, 0.04]]

/** Smooth random numbers from 0 to 1. The grid has cells of `size` points. */
function grains(random, size) {
  const across = Math.ceil(WIDTH / size) + 2
  const grid = Array.from({ length: across * (Math.ceil(HEIGHT / size) + 2) }, () => random())
  return (x, y) => {
    const [i, k] = [Math.floor(x / size), Math.floor(y / size)]
    const [u, v] = [x / size - i, y / size - k]
    const at = (a, b) => grid[(k + b) * across + i + a]
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v
  }
}

/** The colours of the snow as numbers of a picture. It lies at the left edge, and its border is uneven, as that of real snow on a pane. */
export function snowPixels(seed = 4) {
  const random = rng(seed)
  const [coarse, fine] = [grains(random, 11), grains(random, 3)]
  const data = new Uint8ClampedArray(WIDTH * HEIGHT * 4)
  for (let y = 0; y < HEIGHT; y++) for (let x = 0; x < WIDTH; x++) {
    const rough = (coarse(x, y) - 0.5) * 0.5 + (fine(x, y) - 0.5) * 0.35
    const depth = Math.max(...LUMPS.map(([lx, ly, r]) => 1 - Math.hypot(x / WIDTH - lx, y / WIDTH - ly) / r)) + rough * 0.55
    const shade = 214 + 30 * fine(x, y) + 14 * coarse(x, y)
    data.set([shade, shade + 4, shade + 12, 225 * clamp((depth - 0.02) * 2.1)], (y * WIDTH + x) * 4)
  }
  return { data, width: WIDTH, height: HEIGHT }
}

/** Soft snow at one edge of the screen, which melts in some moments. It does not reach the middle of the view. */
export class SnowMark {
  /** `element` is a canvas of the page. */
  constructor(element = document.querySelector('#snow')) {
    this.element = element
    const { data, width, height } = snowPixels()
    Object.assign(element, { width, height })
    element.getContext('2d').putImageData(new ImageData(data, width, height), 0, 0)
  }

  /** `side` is 'left' or 'right'. */
  show(side) {
    const { element } = this
    element.getAnimations().forEach((a) => a.cancel())
    element.hidden = false
    Object.assign(element.style, side === 'left' ? { left: 0, right: 'auto' } : { left: 'auto', right: 0 })
    const at = (y) => `scaleX(${side === 'left' ? 1 : -1}) translateY(${y}px)`
    const melts = element.animate([{ opacity: 0, transform: at(0) }, { opacity: 0.8, transform: at(0), offset: 0.03 }, { opacity: 0.65, transform: at(6), offset: 0.35 }, { opacity: 0, transform: at(26) }], { duration: 2600, easing: 'ease-out' })
    // A new mark cancels the old one, and then this element is still in use.
    melts.finished.then(() => { element.hidden = true }, () => {})
  }
}
