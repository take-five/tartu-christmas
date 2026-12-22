/** Seconds of the green light of the main street and of the crossing one, and of the changes between them. */
const GREEN = [30, 20]
/** A crossing in the middle of a street stops the cars only for the people. */
const LONE = [38, 14]
const [FLASH, AMBER, CLEAR, READY] = [3, 3, 2, 1.5]
/** People need this long to leave the road after their green light. */
const LEAVE = 7
/** Neighbouring signals do not change at the same time. */
const SHIFT = 17

/** Lights as a function of the clock, so they need no memory and nobody has to simulate the ones that nobody sees. */
export class Signals {
  clock = 0

  constructor(plans = []) {
    this.plans = plans.map(({ gates }, i) => {
      const green = gates.some(([, , stage]) => stage) ? GREEN : LONE
      const change = FLASH + AMBER + CLEAR
      return { green, begins: [0, green[0] + change], length: green[0] + green[1] + change * 2, shift: i * SHIFT }
    })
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
    const other = { plan, stage: 1 - stage }
    const t = this.#since(other, clock)
    const end = this.plans[plan].green[1 - stage] + FLASH - LEAVE
    return t < end ? 'walk' : t < end + 3 ? 'flash' : 'stop'
  }
}
