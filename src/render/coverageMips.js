/** Linear light of an sRGB byte. */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4))
const toByte = (v) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))
const CUT = 0.5

/** Share of the texels of rows [from, to) that stay visible when alpha is multiplied by `scale`. */
function coverage({ data, width }, from, to, scale = 1) {
  let n = 0
  for (let i = from * width; i < to * width; i++) if (data[i * 4 + 3] * scale > CUT) n++
  return n / ((to - from) * width)
}

/** Averages 2x2 texels. Colour counts by its alpha, so empty texels do not darken the edges. */
function halve({ data, width, height }) {
  const [w, h] = [width / 2, height / 2]
  const small = new Float32Array(w * h * 4)
  for (let y = 0, o = 0; y < h; y++) {
    for (let x = 0; x < w; x++, o += 4) {
      const i = (y * 2 * width + x * 2) * 4
      let alpha = 0
      for (const k of [i, i + 4, i + width * 4, i + width * 4 + 4]) {
        const a = data[k + 3] + 1e-4
        alpha += a
        for (let c = 0; c < 3; c++) small[o + c] += data[k + c] * a
      }
      for (let c = 0; c < 3; c++) small[o + c] /= alpha
      small[o + 3] = alpha / 4
    }
  }
  return { data: small, width: w, height: h }
}

/**
 * Mip levels for a texture with cut-out shapes in `rows` rows of equal height.
 * Plain averages make thin needles disappear with the distance. Here each row
 * keeps the share of visible texels that it has in the full picture. The last
 * level has two texels per row, so rows do not mix.
 */
export function coverageMips({ data, width, height }, rows) {
  const linear = new Float32Array(data.length)
  const last = height / rows
  for (let row = 0; row < rows; row++) {
    const [from, to] = [row * last * width * 4, (row + 1) * last * width * 4]
    const mean = [0, 0, 0, 1e-9]
    for (let i = from; i < to; i += 4) {
      const a = (linear[i + 3] = data[i + 3] / 255)
      for (let c = 0; c < 3; c++) mean[c] += (linear[i + c] = LINEAR[data[i + c]]) * a
      mean[3] += a
    }
    // The filter also reads empty texels next to a needle.
    for (let i = from; i < to; i += 4) if (data[i + 3] === 0) for (let c = 0; c < 3; c++) linear[i + c] = mean[c] / mean[3]
  }
  const levels = []
  let level = { data: linear, width, height }
  const goals = Array.from({ length: rows }, (_, r) => coverage(level, r * last, (r + 1) * last))
  for (;;) {
    const { width: w, height: h } = level
    const bytes = new Uint8Array(w * h * 4)
    const size = h / rows
    goals.forEach((goal, r) => {
      let [low, high] = [0, 16]
      for (let i = 0; i < 12; i++) {
        const middle = (low + high) / 2
        if (coverage(level, r * size, (r + 1) * size, middle) < goal) low = middle
        else high = middle
      }
      const scale = levels.length ? high : 1
      for (let i = r * size * w * 4; i < (r + 1) * size * w * 4; i += 4) {
        for (let c = 0; c < 3; c++) bytes[i + c] = toByte(level.data[i + c])
        bytes[i + 3] = Math.min(255, Math.round(level.data[i + 3] * scale * 255))
      }
    })
    levels.push({ data: bytes, width: w, height: h })
    if (size <= 2 || w <= 2) return levels
    level = halve(level)
  }
}
