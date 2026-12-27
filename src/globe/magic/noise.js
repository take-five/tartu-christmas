const hash = (i, k) => {
  const v = Math.sin(i * 127.1 + k * 311.7) * 43758.5453
  return v - Math.floor(v)
}

/** Smooth noise from 0 to 1 with one lump for each unit. */
export function noise(x, z) {
  const [i, k] = [Math.floor(x), Math.floor(z)]
  const [s, t] = [x - i, z - k].map((v) => v * v * (3 - 2 * v))
  const row = (r) => hash(i, r) * (1 - s) + hash(i + 1, r) * s
  return row(k) * (1 - t) + row(k + 1) * t
}
