import { createMotion } from '../people/playback.js'

/**
 * Makes the people of a group from its list of members: { id, size or height, look, walk or hold }. They look the same as other
 * people to the renderer. `characters` are the loaded characters by their id.
 */
export function createMembers({ members }, characters, random) {
  return members.map(({ id, size, height, look, walk = 'walk_a', hold, back, side }) => {
    const character = characters.get(id)
    const acts = hold ? { walk: `walk-${hold}`, idle: `idle-${hold}` } : { walk, idle: 'idle_a' }
    acts.talk = acts.idle
    return {
      character, acts, look, back, side,
      // `isGuest` keeps the crowd from changing the face or the clothes.
      isGuest: true,
      scale: size ?? height / character.height,
      width: 1,
      motion: createMotion(acts.walk, random() * character.clips[acts.walk].duration),
      x: 0, y: 0, z: 0, heading: 0, speed: 0,
    }
  })
}

/** Makes the clothes of a group in steps, because each one takes some milliseconds. `dress` of a member lists the steps. */
export function* dressMembers(outfit, { members, dress }) {
  for (const [i, member] of members.entries()) {
    for (const step of member.dress ?? []) {
      step(outfit, outfit.wearers[i])
      yield
    }
  }
  dress?.(outfit)
}
