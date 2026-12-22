/** Seconds of the green light of the main street and of the crossing one, and of the changes between them. */
const GREEN = [30, 20]
/** Where crossings nearby change together with a large junction, its two streets carry nearly the same traffic. */
const EVEN = [26, 26]
/** A crossing in the middle of a street stops the cars only for the people. */
const LONE = [38, 14]
const [FLASH, AMBER, CLEAR, READY] = [3, 3, 2, 1.5]
/** The green light for people ends at least this long before the one for the cars that go with them. */
const LEAVE = 7
/** At a crossing in the middle of a street people have at least this long to start. */
const START = 6
/** Slow people walk at this pace, in m/s. */
const SLOW = 1.2
/** Neighbouring signals do not change at the same time. */
const SHIFT = 17

/** The longest way over a street with lights, also over both halves of it, in metres. */
const longest = (walks, stage) => Math.max(0, ...walks.filter((w) => w[4] === stage).flatMap(([x, z, , half], i, all) => all.slice(i).map((o) => (Math.hypot(o[0] - x, o[1] - z) < 120 ? Math.hypot(o[0] - x, o[1] - z) + half + o[3] : half * 2) / 10)))

/** Lights as a function of the clock, so they need no memory and nobody has to simulate the ones that nobody sees. */
export class Signals {
  clock = 0

  constructor(plans = []) {
    const leaves = plans.map(({ walks = [] }) => [0, 1].map((stage) => Math.max(LEAVE, longest(walks, stage) / SLOW - AMBER - CLEAR)))
    const leaders = new Set(plans.map(({ follows }) => follows))
    const own = plans.map(({ gates }, i) => {
      const green = gates.some(([, , stage]) => stage) ? (leaders.has(i) ? EVEN : GREEN) : [LONE[0], Math.max(LONE[1], leaves[i][0] + START - FLASH)]
      const change = FLASH + AMBER + CLEAR
      return { green, begins: [0, green[0] + change], length: green[0] + green[1] + change * 2, shift: i * SHIFT }
    })
    // The crossings beside a large junction change together with it.
    this.plans = plans.map(({ follows }, i) => ({ ...own[follows ?? i], leave: leaves[i] }))
  }

  /** Seconds since the green light of a stage began. */
  #since({ plan, stage }, clock) {
    const { begins, length, shift } = this.plans[plan]
    return (((clock + shift - begins[stage]) % length) + length) % length
  }

  /** The light for cars at a gate { plan, stage }: green, flash, amber, red, or ready for red with amber. */
  light(gate, clock = this.clock) {
    const { green, length } = this.plans[gate.plan]
    const t = this.#since(gate, clock)
    const end = green[gate.stage]
    if (t < end) return 'green'
    if (t < end + FLASH) return 'flash'
    if (t < end + FLASH + AMBER) return 'amber'
    return t > length - READY ? 'ready' : 'red'
  }

  /** True when a vehicle must stop at a gate, if it still can. */
  stops(gate, clock = this.clock) {
    const light = this.light(gate, clock)
    return light !== 'green' && light !== 'flash'
  }

  /** The light for people who cross the street of a stage: walk, flash or stop. They walk while the other street has green. */
  walk({ plan, stage }, clock = this.clock) {
    const t = this.#since({ plan, stage: 1 - stage }, clock)
    const end = this.plans[plan].green[1 - stage] + FLASH - this.plans[plan].leave[stage]
    return t < end ? 'walk' : t < end + 3 ? 'flash' : 'stop'
  }

  /** Seconds from the start of the green light for people until the cars of the street that they cross can drive. */
  window({ plan, stage }) {
    return this.plans[plan].green[1 - stage] + FLASH + AMBER + CLEAR
  }

  /** Seconds until the cars of the street of a stage can drive, for people who cross it while they stand. */
  timeLeft({ plan, stage }, clock = this.clock) {
    return Math.max(0, this.window({ plan, stage }) - this.#since({ plan, stage: 1 - stage }, clock))
  }
}
