import { GateFinder, gatePlaces } from './gates.js'
import { Signals } from './Signals.js'
import { Streets } from './Streets.js'
import { Traffic } from './Traffic.js'

/** Loads the street network with its signals. The buses need the signals, and the cars come later. */
export async function loadTraffic() {
  const response = await fetch('./town/traffic.json')
  if (!response.ok) throw new Error(`traffic.json is missing (${response.status})`)
  const data = await response.json()
  const streets = new Streets(data)
  let pause = performance.now()
  const signals = new Signals(data.plans)
  // The lanes with stop lines take about 20 ms together.
  for (const { gates } of data.plans) {
    for (const [id] of gates) streets.lanes(id)
    if (performance.now() > pause + 4) {
      await new Promise(requestAnimationFrame)
      pause = performance.now()
    }
  }
  const finder = new GateFinder(gatePlaces(streets))
  return { plans: data.plans, signals, traffic: new Traffic(streets, signals), gatesAlong: (track) => finder.along(track) }
}
