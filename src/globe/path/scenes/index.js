import { WayScene } from './WayScene.js'
import { band } from './band.js'
import { busQueue } from './busQueue.js'
import { candles } from './candles.js'
import { cocoa } from './cocoa.js'
import { fiddler } from './fiddler.js'
import { fishThief } from './fishThief.js'
import { gingerMan } from './gingerMan.js'
import { helpers } from './helpers.js'
import { longTree } from './longTree.js'
import { mice } from './mice.js'
import { monk } from './monk.js'
import { neighbours } from './neighbours.js'
import { parcels } from './parcels.js'
import { porch } from './porch.js'
import { race } from './race.js'
import { shovels } from './shovels.js'
import { slide } from './slide.js'
import { sneak } from './sneak.js'
import { snowball } from './snowball.js'
import { squirrel } from './squirrel.js'
import { students } from './students.js'
import { uphill } from './uphill.js'

/** The scenes along the way. A new one is a plan as in WayScene.js, and one more name here. It wakes with the district around its place. */
const PLANS = { students, band, race, helpers, squirrel, monk, sneak, shovels, cocoa, longTree, snowball, fiddler, candles, slide, fishThief, neighbours, uphill, parcels, busQueue, gingerMan, mice, porch }

export const wayScenes = (world, wake) => Object.fromEntries(Object.entries(PLANS).map(([name, plan]) => [name, new WayScene(world, wake, plan)]))
