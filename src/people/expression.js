import { rng } from '../random.js'
import { BITE, SIP } from './moves/dining.js'

// The eyes move before the head, the mouth moves while somebody talks, and people smile a little at each other. The shader of face.js draws this.

/** Nobody sees the small movements of a face farther away than this, in metres. */
export const CLOSE = 9
/** The largest angles of the eyes to the side, and up or down. */
const [ASIDE, UPWARD] = [0.45, 0.25]
/** Even eyes that rest on something jump a little: seconds between two jumps, and their size with and without something to look at. */
const [JUMPS, STEADY, IDLE] = [[0.35, 2.4], [0.035, 0.02], [0.2, 0.07]]
/** Seconds of speech, and of the silence after it. */
const [SPEAKS, SILENT] = [[1.6, 5], [0.7, 3]]
/** Seconds of one syllable. */
const SYLLABLE = [0.13, 0.27]
const TALKS = /^(talk|walk-talk|dine|sit)/
/** People at a table also eat and drink, and nobody talks alone on a seat. */
const SOMETIMES = /^(dine|sit)/

const MEALS = { sip: SIP, bite: BITE }

const random = rng(4711)
const clamp = (v, most) => Math.max(-most, Math.min(most, v))

/** How far the mouth is open for the cup or the fork at a moment of a clip. */
function openFor(clip, time) {
  if (!(clip in MEALS)) return 0
  const { mouth: [from, to], open } = MEALS[clip]
  return time > from && time < to ? open * Math.sin(((time - from) / (to - from)) * Math.PI) : 0
}

export const createExpression = () => ({ yaw: 0, pitch: 0, jaw: 0, smile: 0, jump: 0, stray: [0, 0], isSpeaking: false, phrase: random() * 2, syllable: 0, length: 0.2, size: 0, mood: random() ** 2 * 0.5 })

/**
 * `time` is the moment in the clip. `ahead` { yaw, pitch } is what is left between the head and the thing that somebody looks at. `isMeeting` is true for a look at a person,
 * `isListener` for somebody in a group with another speaker, `hears()` tells whether a companion is speaking, and `hasCompany()` whether there is one.
 */
export function express(face, { clip, time, ahead, isMeeting, isListener = false, hears, hasCompany }, dt) {
  face.jump -= dt
  if (face.jump < 0) {
    face.jump = random.range(...JUMPS)
    face.stray = (isMeeting ? STEADY : IDLE).map((size) => random.range(-size, size))
  }
  // An eye reaches its goal in a twentieth of a second.
  const quick = 1 - Math.exp(-45 * dt)
  face.yaw += (clamp(ahead.yaw + face.stray[0], ASIDE) - face.yaw) * quick
  face.pitch += (clamp(ahead.pitch + face.stray[1], UPWARD) - face.pitch) * quick

  face.phrase -= dt
  if (isListener || !TALKS.test(clip)) face.isSpeaking = false
  else if (face.phrase < 0) {
    face.isSpeaking = !face.isSpeaking && !hears() && (!SOMETIMES.test(clip) || (hasCompany() && random() < 0.5))
    face.phrase = random.range(...(face.isSpeaking ? SPEAKS : SILENT))
  }
  face.syllable += dt / face.length
  if (face.syllable >= 1) Object.assign(face, { syllable: 0, length: random.range(...SYLLABLE), size: random.range(0.15, 0.8) })
  const open = face.isSpeaking ? face.size * Math.sin(face.syllable * Math.PI) : openFor(clip, time)
  face.jaw += (open - face.jaw) * (1 - Math.exp(-28 * dt))
  face.smile += (Math.min(1, face.mood + (isMeeting ? 0.45 : 0)) - face.smile) * (1 - Math.exp(-3 * dt))
}

/** Four numbers for the shader. */
export const packFace = (face) => (face ? [face.yaw, face.pitch, face.jaw, face.smile] : [0, 0, 0, 0])
