// Turns pictures into the blocks of 4 x 4 pixels that a graphics chip reads directly (BC3 and BC5). They need a quarter or half of the memory.

const { min, max, round } = Math
const BLOCK = 16

/** Eight bytes for one channel: its two ends, and three bits for each pixel. */
function oneChannel(values, out, at) {
  let [low, high] = [255, 0]
  for (let i = 0; i < 16; i++) { low = min(low, values[i]); high = max(high, values[i]) }
  out[at] = high
  out[at + 1] = low
  if (high === low) return
  const scale = 7 / (high - low)
  let bits = 0
  let count = 0
  let to = at + 2
  for (let i = 0; i < 16; i++) {
    // 0 is the high end, 1 the low end and 2 to 7 lie between them.
    const step = round((high - values[i]) * scale)
    bits |= (step === 0 ? 0 : step === 7 ? 1 : step + 1) << count
    count += 3
    while (count >= 8) {
      out[to++] = bits & 255
      bits >>= 8
      count -= 8
    }
  }
}

const short = (r, g, b) => (round(r * 31 / 255) << 11) | (round(g * 63 / 255) << 5) | round(b * 31 / 255)
const near = (v, most) => max(0, min(most, v))

/** Eight bytes for a colour. The two ends lie on the longest axis of the colours of the block. */
function colour(rgb, out, at) {
  const mean = [0, 0, 0]
  for (let i = 0; i < 48; i++) mean[i % 3] += rgb[i] / 16
  let [xx, xy, xz, yy, yz, zz] = [0, 0, 0, 0, 0, 0]
  for (let i = 0; i < 48; i += 3) {
    const [x, y, z] = [rgb[i] - mean[0], rgb[i + 1] - mean[1], rgb[i + 2] - mean[2]]
    xx += x * x; xy += x * y; xz += x * z; yy += y * y; yz += y * z; zz += z * z
  }
  let [ax, ay, az] = [1, 1, 1]
  for (let i = 0; i < 4; i++) {
    const [x, y, z] = [xx * ax + xy * ay + xz * az, xy * ax + yy * ay + yz * az, xz * ax + yz * ay + zz * az]
    const long = max(Math.abs(x), Math.abs(y), Math.abs(z)) || 1
    ax = x / long; ay = y / long; az = z / long
  }
  const size = ax * ax + ay * ay + az * az || 1
  let [low, high] = [Infinity, -Infinity]
  const along = (i) => ((rgb[i] - mean[0]) * ax + (rgb[i + 1] - mean[1]) * ay + (rgb[i + 2] - mean[2]) * az) / size
  for (let i = 0; i < 48; i += 3) {
    const t = along(i)
    low = min(low, t)
    high = max(high, t)
  }
  const inset = (high - low) / 32
  const end = (t) => short(near(mean[0] + ax * t, 255), near(mean[1] + ay * t, 255), near(mean[2] + az * t, 255))
  low += inset
  high -= inset
  let [first, last] = [end(high), end(low)]
  const isTurned = first < last
  if (isTurned) [first, last] = [last, first]
  out[at] = first & 255; out[at + 1] = first >> 8; out[at + 2] = last & 255; out[at + 3] = last >> 8
  // With two equal ends all pixels have the first one.
  if (first === last) return
  for (let y = 0; y < 4; y++) {
    let bits = 0
    for (let x = 0; x < 4; x++) {
      const step = near(round(((high - along((y * 4 + x) * 3)) / (high - low)) * 3), 3)
      const own = isTurned ? 3 - step : step
      bits |= [0, 2, 3, 1][own] << (x * 2)
    }
    out[at + 4 + y] = bits
  }
}

/** The blocks of a picture with `channels` numbers for each pixel: 4 is a colour with a share (BC3), and 2 are two shares (BC5). */
export function blocksOf(pixels, size, channels) {
  const across = max(1, size >> 2)
  const out = new Uint8Array(across * across * BLOCK)
  const lists = Array.from({ length: channels }, () => new Uint8Array(16))
  const rgb = new Uint8Array(48)
  for (let by = 0, at = 0; by < across; by++) for (let bx = 0; bx < across; bx++, at += BLOCK) {
    for (let i = 0; i < 16; i++) {
      const from = (min(size - 1, by * 4 + (i >> 2)) * size + min(size - 1, bx * 4 + (i & 3))) * channels
      for (let c = 0; c < channels; c++) {
        lists[c][i] = pixels[from + c]
        if (channels === 4 && c < 3) rgb[i * 3 + c] = pixels[from + c]
      }
    }
    oneChannel(channels === 4 ? lists[3] : lists[0], out, at)
    if (channels === 4) colour(rgb, out, at + 8)
    else oneChannel(lists[1], out, at + 8)
  }
  return out
}

/** The picture at half its size. */
export function halved(pixels, size, channels) {
  const half = size >> 1
  const out = new Uint8Array(half * half * channels)
  const row = size * channels
  for (let y = 0, to = 0; y < half; y++) for (let x = 0; x < half; x++) for (let c = 0; c < channels; c++) {
    const from = y * 2 * row + x * 2 * channels + c
    out[to++] = (pixels[from] + pixels[from + channels] + pixels[from + row] + pixels[from + row + channels] + 2) >> 2
  }
  return out
}

/** All sizes of a picture down to one pixel. */
export function sizesOf(pixels, size, channels, make = blocksOf) {
  const out = []
  for (;;) {
    out.push({ data: make(pixels, size, channels), width: size, height: size })
    if (size === 1) return out
    pixels = halved(pixels, size, channels)
    size >>= 1
  }
}

/** Takes the four squares of a picture apart, from the top: the colour, the share of the dye, and the two slopes of the relief. */
export function partsOf(rgba, size) {
  const area = size * size
  const [colours, relief] = [new Uint8Array(area * 4), new Uint8Array(area * 2)]
  for (let i = 0; i < area; i++) {
    colours[i * 4] = rgba[i * 4]
    colours[i * 4 + 1] = rgba[i * 4 + 1]
    colours[i * 4 + 2] = rgba[i * 4 + 2]
    colours[i * 4 + 3] = rgba[(area + i) * 4]
    relief[i * 2] = rgba[(area * 2 + i) * 4]
    relief[i * 2 + 1] = rgba[(area * 3 + i) * 4]
  }
  return { colours, relief }
}
