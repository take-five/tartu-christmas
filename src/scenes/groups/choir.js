import { ChoirStory } from '../stories/ChoirStory.js'
import { addFolder, addMouth } from '../wear/folder.js'
import { addShortHair } from '../wear/headwear.js'

/** The middle of the front of the town hall, where the wall meets the ground, and the direction out of the door. */
const [DOOR, OUT] = [[-33.13, 7.54], Math.atan2(0.9104, -0.4137)]
/** Metres from the wall to the conductor. The rows are on the third step, on the fifth one, and on the landing. */
const [CONDUCTOR, FRONT, MIDDLE, BACK] = [3.75, 2.4, 1.8, 1.12]
/** Twelve different people are many triangles, so they get the simpler models already from these distances in metres. */
const STEPS = [6, 25]
const SCARF = '#8e1f26'
const [BLACK, NAVY, GREY] = ['#2e3036', '#33436b', '#6a6d74']

/** `side` is in metres to the right as the choir looks. All have a scarf of one colour and dark coats. */
const singer = (id, side, out, coat, hat, extra) => ({
  id, size: 1, at: [side, out - CONDUCTOR], faces: Math.atan2(side, CONDUCTOR - out) * 0.5, pose: 'pose-singRest', steps: STEPS,
  look: { coat, hat, scarf: SCARF, trousers: '#2b2d35', shoes: '#1b1715', hair: '#4a3020', bag: '#1f2126', ...extra },
  dress: [addFolder, addMouth],
})

/**
 * The recording is a choir of men, so all of them are men. They leave both sides of the steps free, because people walk up to the door there.
 */
export const choir = {
  name: 'choir',
  piece: 'rose',
  members: [
    { id: 'm8', size: 1.01, at: [0, 0], faces: Math.PI, pose: 'idle_a', steps: STEPS, look: { coat: BLACK, hat: BLACK, scarf: SCARF, trousers: '#1f2126', shoes: '#141212', hair: '#85817b', bag: '#1f2126', noHat: true }, dress: [(outfit, wearer) => addShortHair(outfit, wearer, '#8f8a82')] },
    singer('m1', -0.72, FRONT, NAVY, '#2b2d33', { size: 0.97 }),
    singer('m10', 0, FRONT, BLACK, '#5a5d66', { hair: '#a8834e' }),
    singer('m6', 0.72, FRONT, GREY, SCARF),
    singer('m4', -1.08, MIDDLE, BLACK, SCARF, { hair: '#1a1310' }),
    singer('m2', -0.36, MIDDLE, GREY, '#232a3d', { hair: '#c9c6c0' }),
    singer('m11', 0.36, MIDDLE, NAVY, '#3c3e44', { hair: '#5f4028' }),
    singer('m12', 1.08, MIDDLE, BLACK, '#2b2d33'),
    singer('m5', -1.1, BACK, GREY, '#2b2d33', { hair: '#1a1310' }),
    singer('m7', -0.37, BACK, NAVY, '#2b2d33'),
    singer('m3', 0.37, BACK, BLACK, '#5a5d66', { hair: '#a8a49e' }),
    singer('m9', 1.1, BACK, NAVY, SCARF, { hair: '#3d2a1c' }),
  ],
  story: (group, world) => new ChoirStory(group, world),
  spots: [{ at: [DOOR[0] + Math.sin(OUT) * CONDUCTOR, DOOR[1] + Math.cos(OUT) * CONDUCTOR], heading: OUT }],
}
