import { WayScene } from './WayScene.js'
import { band } from './band.js'
import { race } from './race.js'
import { students } from './students.js'

/** The scenes along the way. A new one is a plan as in WayScene.js, and one more name here. It wakes with the district around its place. */
const PLANS = { students, band, race }

export const wayScenes = (world, wake) => Object.fromEntries(Object.entries(PLANS).map(([name, plan]) => [name, new WayScene(world, wake, plan)]))
