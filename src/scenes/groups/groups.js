import { brassQuartet } from './brassQuartet.js'
import { churchgoers } from './churchgoers.js'
import { couple } from './couple.js'
import { dogWalker } from './dogWalker.js'
import { folkDress } from './folkDress.js'
import { kindergarten } from './kindergarten.js'
import { musician } from './musician.js'
import { santa } from './santa.js'
import { shoppers } from './shoppers.js'
import { snowballFight } from './snowballFight.js'
import { snowmanFamily } from './snowmanFamily.js'
import { students } from './students.js'
import { tour } from './tour.js'
import { treeCarriers } from './treeCarriers.js'
import { wedding } from './wedding.js'
import { WAYS } from './ways.js'

/** All groups that walk through the centre: { id, name, pace, members, ways, isOneWay, isTied, until, story }. */
export const GROUPS = Object.entries({ folkDress, students, kindergarten, shoppers, treeCarriers, dogWalker }).map(([id, group]) => ({ id, ways: WAYS[id], ...group }))

/** Groups that stand at one of their spots: { id, name, members, spots, room, story, isAlways }, see StandingGroup. One that is there `isAlways` does not take turns. */
export const STANDING = Object.entries({ santa, couple, wedding, tour, snowballFight, musician, brassQuartet, snowmanFamily }).map(([id, group]) => ({ id, ...group }))

/** Groups that do not take turns, because something in the town calls them, see Scenes.call(). */
export const CALLED = Object.entries({ churchgoers }).map(([id, group]) => ({ id, ...group }))

export const SCENES = [...GROUPS, ...STANDING, ...CALLED]
