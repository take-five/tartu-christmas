// Heads in life size. The origin is between the eyes and the ears, +z is the front, and the top is at 0.118.
const { sin, cos, abs, max } = Math
const both = [1, -1]

/**
 * Face from its bones. The numbers of `look` are changes from an average face: `jaw` and `cheeks` are widths,
 * `nose` is its length, `brow` its weight, and `age` deepens the lines.
 */
function face(clay, { jaw = 1, chin = 0, nose = 1, brow = 1, cheeks = 1, age = 0.4, child = false, lips = 1 }) {
  if (child) return childFace(clay)
  clay.ball([0, 0.032, -0.014], [0.076, 0.087, 0.1])
  clay.ball([0, -0.022, 0.03], [0.066 * cheeks, 0.084, 0.063], { k: 0.03 })
  for (const s of both) {
    clay.bar([0.05 * s * jaw, -0.058, 0.004], 0.018, [0.016 * s * jaw, -0.1 - chin, 0.066], 0.019, { k: 0.03 })
    clay.ball([0.044 * s * cheeks, -0.02, 0.063], 0.018, { k: 0.022 })
  }
  clay.ball([0, -0.1 - chin, 0.074], [0.02 * jaw, 0.016, 0.017], { k: 0.02 })
  for (const s of both) {
    clay.bar([0.012 * s, 0.02, 0.092], 0.009 * brow, [0.046 * s, 0.021, 0.074], 0.008 * brow, { k: 0.013 })
    clay.ball([0.032 * s, 0.002, 0.106], [0.019, 0.0125, 0.02], { op: 'cut', k: 0.016 })
    clay.ball([0.0315 * s, -0.0005, 0.0755], 0.0145, { k: 0.002 })
    clay.path([[0.017 * s, 0.001, 0.087, 0.0022], [0.031 * s, 0.0085, 0.0895, 0.003], [0.047 * s, 0.001, 0.08, 0.0024]], { k: 0.003 })
    clay.path([[0.018 * s, -0.004, 0.0865, 0.0018], [0.032 * s, -0.0095, 0.087, 0.0022], [0.046 * s, -0.003, 0.08, 0.0018]], { k: 0.004 })
  }
  const tip = -0.036 * nose
  clay.bar([0, 0.014, 0.093], 0.0075, [0, tip, 0.112 + 0.006 * nose], 0.0105, { k: 0.012 })
  for (const s of both) clay.ball([0.011 * s, tip - 0.003, 0.103], [0.0085, 0.008, 0.011], { k: 0.006 })
  clay.path([[-0.022, -0.0665, 0.0765, 0.004], [-0.008, -0.062, 0.0865, 0.0048 * lips], [0.008, -0.062, 0.0865, 0.0048 * lips], [0.022, -0.0665, 0.0765, 0.004]], { k: 0.012 })
  clay.path([[-0.019, -0.071, 0.076, 0.004], [0, -0.074, 0.0855, 0.0056 * lips], [0.019, -0.071, 0.076, 0.004]], { k: 0.012 })
  clay.path([[-0.024, -0.0675, 0.081, 0.0016], [0, -0.0668, 0.0925, 0.0016], [0.024, -0.0675, 0.081, 0.0016]], { op: 'cut', k: 0.004 })
  if (age) for (const s of both) clay.path([[0.018 * s, tip + 0.004, 0.103, 0.0022], [0.031 * s, -0.056, 0.092, 0.0028], [0.035 * s, -0.078, 0.083, 0.002]], { op: 'cut', k: 0.02 * age })
  ears(clay)
}

function childFace(clay) {
  clay.ball([0, 0.03, -0.012], [0.08, 0.088, 0.1])
  clay.ball([0, -0.03, 0.03], [0.062, 0.068, 0.058], { k: 0.03 })
  clay.ball([0, -0.083, 0.062], [0.018, 0.013, 0.016], { k: 0.02 })
  for (const s of both) {
    clay.ball([0.037 * s, -0.04, 0.062], 0.024, { k: 0.02 })
    clay.ball([0.031 * s, -0.004, 0.103], [0.018, 0.013, 0.016], { op: 'cut', k: 0.014 })
    clay.ball([0.0305 * s, -0.005, 0.0735], 0.014, { k: 0.002 })
    clay.path([[0.018 * s, -0.004, 0.086, 0.002], [0.031 * s, 0.004, 0.0885, 0.0026], [0.045 * s, -0.004, 0.08, 0.002]], { k: 0.004 })
  }
  clay.bar([0, 0, 0.087], 0.007, [0, -0.032, 0.101], 0.0095, { k: 0.012 })
  clay.path([[-0.016, -0.056, 0.082, 0.004], [0, -0.053, 0.091, 0.006], [0.016, -0.056, 0.082, 0.004]], { k: 0.008 })
  clay.path([[-0.013, -0.062, 0.081, 0.004], [0, -0.064, 0.089, 0.006], [0.013, -0.062, 0.081, 0.004]], { k: 0.008 })
  clay.path([[-0.018, -0.0585, 0.085, 0.0016], [0, -0.0585, 0.0965, 0.0016], [0.018, -0.0585, 0.085, 0.0016]], { op: 'cut', k: 0.004 })
  ears(clay)
}

function ears(clay) {
  for (const s of both) {
    clay.ball([0.079 * s, -0.012, -0.014], [0.008, 0.031, 0.018], { turn: [-0.2, 0.35 * s, 0], k: 0.008 })
    clay.ball([0.087 * s, -0.009, -0.008], [0.006, 0.019, 0.009], { turn: [-0.2, 0.35 * s, 0], op: 'cut', k: 0.006 })
  }
}

/** Fine lines of hair across the direction `way`. */
const strands = (deep, n, way = [1, 0, 0.5], curl = 0) => (x, y, z) => deep * sin((x * way[0] + y * way[1] + z * way[2]) * n + curl * sin(y * 55 + z * 30))
const curls = (deep, n) => (x, y, z) => deep * sin(x * n) * sin(y * n + 1) * sin(z * n + 2) * 2

const HAIR = {
  bald: () => {},
  /** Hair around a bald top. */
  wreath: (clay, { thick = 1 }) => {
    for (const s of both) clay.ball([0.056 * s, 0.018, -0.03], [0.03 * thick, 0.05, 0.062], { k: 0.012, grain: strands(0.002, 260, [0, 0.4, 1]) })
    clay.ball([0, 0, -0.075], [0.066, 0.06, 0.042], { k: 0.015, grain: strands(0.002, 260, [1, 0.4, 0]) })
  },
  short: (clay, { thick = 1, front = 0.066, part }) => {
    const grain = strands(0.0013, 230, [1, 0, 0.35])
    clay.ball([0, 0.045, -0.024], [0.083, 0.083 + 0.007 * thick, 0.096], { k: 0.006, grain })
    clay.ball([0, front + 0.006, 0.052], [0.056, 0.024 * thick, 0.034], { turn: [0.5, 0, 0], k: 0.014, grain })
    for (const s of both) clay.ball([0.069 * s, 0.012, -0.006], [0.013, 0.036, 0.036], { k: 0.01, grain: strands(0.0015, 260, [0, 0.3, 1]) })
    clay.ball([0, -0.028, -0.082], [0.058, 0.05, 0.03], { k: 0.012, grain })
    if (part) clay.bar([0.034 * part, 0.125, -0.02], 0.002, [0.036 * part, 0.098, 0.066], 0.002, { op: 'cut', k: 0.012 })
  },
  /** Combed back from a high forehead. */
  back: (clay, { thick = 1, front = 0.08 }) => {
    const grain = strands(0.002, 200, [1, 0, 0])
    clay.ball([0, 0.048, -0.032], [0.082, 0.082 + 0.009 * thick, 0.094], { k: 0.006, grain })
    clay.ball([0, front + 0.004, 0.036], [0.05, 0.026 * thick, 0.035], { turn: [0.7, 0, 0], k: 0.016, grain })
    for (const s of both) clay.ball([0.072 * s, 0.008, -0.02], [0.016 * thick, 0.046, 0.042], { k: 0.012, grain: strands(0.002, 240, [0, 1, 0.4]) })
    clay.ball([0, -0.034, -0.086], [0.062, 0.052, 0.032 * thick], { k: 0.012, grain })
  },
  /** Down to the collar, in waves that leave the face free. */
  long: (clay, { thick = 1, down = 0.15, parted = 0, wave = 1 }) => {
    const grain = strands(0.003 * wave, 170, [1, 0, 0.3], 1.2 * wave)
    clay.ball([0, 0.05, -0.02], [0.09, 0.083 + 0.008 * thick, 0.1], { k: 0.008, grain })
    for (const s of both) {
      clay.path([[0.04 * s + parted, 0.108, 0.045, 0.02], [0.077 * s, 0.05, 0.035, 0.024 * thick], [0.088 * s, -0.02, 0.012, 0.026 * thick], [0.085 * s, -0.075, 0.006, 0.029 * thick], [0.078 * s, -down, -0.002, 0.016]], { k: 0.018, grain: strands(0.0025 * wave, 190, [0.12, 1, 0.8]) })
      clay.path([[0.045 * s, 0.03, -0.08, 0.04], [0.045 * s, -0.06, -0.075, 0.042 * thick], [0.04 * s, -down, -0.066, 0.03]], { k: 0.024, grain: strands(0.0025 * wave, 190, [0.05, 1, 0.8]) })
      clay.path([[0.07 * s, 0.03, -0.03, 0.03 * thick], [0.072 * s, -down * 0.95, -0.036, 0.028 * thick]], { k: 0.02, grain: strands(0.0025 * wave, 190, [0.12, 1, 0.8]) })
    }
  },
  curly: (clay, { thick = 1, down = 0.09 }) => {
    const grain = curls(0.0075, 95)
    clay.ball([0, 0.045, -0.026], [0.094 * thick, 0.094 * thick, 0.104], { k: 0.012, grain })
    clay.ball([0, 0.096, 0.036], [0.06, 0.027 * thick, 0.036], { k: 0.012, grain })
    for (const s of both) clay.path([[0.082 * s, 0.03, -0.01, 0.03 * thick], [0.084 * s, -down, -0.03, 0.034 * thick]], { k: 0.015, grain: (t, u, v) => 0.006 * sin(t * 95) * sin(u * 90 + 1) * cos(v * 80) })
    clay.ball([0, -0.03, -0.09], [0.08, 0.075, 0.045 * thick], { k: 0.015, grain })
  },
  /** Drawn to a low knot at the neck. */
  knot: (clay) => {
    const grain = strands(0.002, 200, [1, 0, 0.2])
    clay.ball([0, 0.042, -0.02], [0.084, 0.087, 0.1], { k: 0.005, grain })
    for (const s of both) clay.path([[0.012 * s, 0.112, 0.052, 0.014], [0.07 * s, 0.055, 0.045, 0.016], [0.08 * s, 0, -0.008, 0.015]], { k: 0.01, grain: strands(0.0015, 260, [0, 1, 1]) })
    clay.ball([0, -0.03, -0.108], [0.042, 0.036, 0.03], { k: 0.008, grain: curls(0.003, 120) })
  },
  baby: (clay) => {
    const grain = strands(0.003, 130, [1, 0, 0.6], 1.4)
    clay.ball([0, 0.044, -0.022], [0.087, 0.086, 0.099], { k: 0.006, grain })
    clay.ball([0, 0.082, 0.052], [0.05, 0.022, 0.03], { turn: [0.6, 0, 0], k: 0.012, grain })
    for (const s of both) clay.ball([0.075 * s, 0.01, -0.02], [0.013, 0.04, 0.04], { k: 0.01, grain })
  },
}

const BEARD = {
  full: (clay, { long = 0, wide = 1 }) => {
    const grain = strands(0.003, 200, [1, 0, 0.3], 0.8)
    for (const s of both) clay.path([[0.071 * s, -0.018, 0.012, 0.011], [0.058 * s * wide, -0.066, 0.03, 0.021], [0.024 * s * wide, -0.108 - long * 0.4, 0.066, 0.028]], { k: 0.02, grain: strands(0.002, 230, [1, 1, 0]) })
    clay.ball([0, -0.108 - long * 0.5, 0.071], [0.034 * wide, 0.028 + long * 0.55, 0.027], { turn: [-0.15, 0, 0], k: 0.018, grain })
  },
  goatee: (clay, { long = 0 }) => {
    clay.ball([0, -0.105 - long * 0.5, 0.083], [0.019, 0.026 + long * 0.55, 0.017], { k: 0.012, grain: strands(0.002, 260, [1, 0, 0]) })
  },
  /** Only beside the ears. */
  sides: (clay) => {
    for (const s of both) clay.path([[0.071 * s, 0, 0.012, 0.011], [0.063 * s, -0.045, 0.02, 0.014], [0.053 * s, -0.066, 0.036, 0.009]], { k: 0.012, grain: strands(0.002, 240, [1, 1, 0]) })
  },
}

const MOUSTACHE = {
  full: (clay, n) => {
    for (const s of both) clay.path([[0.003 * s, -0.05, 0.104, 0.0085 * n], [0.018 * s, -0.056, 0.099, 0.008 * n], [0.034 * s, -0.07, 0.084, 0.005 * n]], { k: 0.007, grain: strands(0.0012, 300, [1, 0, 0]) })
  },
  /** Ends that point up and out. */
  curled: (clay, n) => {
    for (const s of both) clay.path([[0.003 * s, -0.051, 0.104, 0.008 * n], [0.022 * s, -0.058, 0.098, 0.0075 * n], [0.04 * s, -0.056, 0.086, 0.0045 * n], [0.05 * s, -0.046, 0.08, 0.0025]], { k: 0.007 })
  },
}

/**
 * Head at the origin of `clay`. `hair`, `beard` and `moustache` are a name or [name, options].
 * The neck reaches 0.2 below the origin.
 */
export function addHead(clay, { hair = 'short', beard, moustache, neck = 1, hat, ...look } = {}) {
  const pick = (table, choice) => {
    const [name, options = {}] = [choice].flat()
    table[name](clay, options)
  }
  face(clay, look)
  clay.bar([0, -0.075, -0.02], 0.051 * neck, [0, -0.17, -0.026], 0.054 * neck, { k: 0.022 })
  if (!look.child) for (const s of both) clay.bar([0.05 * s, -0.05, -0.03], 0.012, [0.012 * s, -0.175, 0.018], 0.008, { k: 0.02 })
  pick(HAIR, hair)
  if (beard) pick(BEARD, beard)
  if (moustache) {
    const [name, size = 1] = [moustache].flat()
    MOUSTACHE[name](clay, size)
  }
  if (hat) HATS[hat](clay)
}

const HATS = {
  bowler: (clay) => {
    const c = clay.within([0, 0.052, -0.01], [-0.06, 0, 0])
    c.loft([[0, 0, 0, 0.1, 0.12], [0, 0.03, 0, 0.1, 0.12], [0, 0.075, 0, 0.086, 0.104], [0, 0.105, 0, 0.05, 0.062], [0, 0.112, 0, 0.012, 0.015]], { k: 0.006 })
    c.loft([[0, -0.009, 0, 0.128, 0.152], [0, 0.01, 0, 0.133, 0.157]], { k: 0.006, round: 0.009 })
  },
  felt: (clay) => {
    const c = clay.within([0, 0.045, -0.008], [-0.04, 0, 0])
    c.loft([[0, 0, 0, 0.096, 0.114], [0, 0.05, 0, 0.09, 0.108], [0, 0.1, 0, 0.08, 0.095], [0, 0.122, 0, 0.056, 0.068]], { k: 0.006 })
    c.bar([0, 0.13, -0.05], 0.012, [0, 0.13, 0.06], 0.008, { op: 'cut', k: 0.02 })
    c.loft([[0, -0.009, 0, 0.158, 0.178], [0, 0.009, 0, 0.165, 0.186]], { k: 0.008, round: 0.009, grain: (x, y, z) => 0.004 * z * 10 * abs(x) })
  },
  /** Wide hat of the 17th century with one side turned up and a feather. */
  plumed: (clay) => {
    const c = clay.within([0, 0.055, -0.012], [-0.12, 0, 0.1])
    c.loft([[0, 0, 0, 0.094, 0.11], [0, 0.06, 0, 0.082, 0.098], [0, 0.098, 0, 0.06, 0.074], [0, 0.108, 0, 0.02, 0.026]], { k: 0.01 })
    c.brim(0.205, 0.009, (a) => max(0, cos(a - 1.5)) ** 2 * 0.075 + 0.014 * sin(a * 3) + 0.006, { k: 0.01 })
    c.path([[0.07, 0.06, 0.06, 0.015], [0.115, 0.115, -0.02, 0.026], [0.095, 0.125, -0.12, 0.028], [0.06, 0.07, -0.21, 0.014]], { k: 0.01, grain: strands(0.004, 160, [1, 0.6, 0.6]) })
  },
}
