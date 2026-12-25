import { Dog } from '../dog/Dog.js'
import { createMotion } from '../people/playback.js'

/**
 * Makes the people of a group from its list of members: { id, size or height, look, walk or hold }, with `pose` for somebody
 * who stands. They look the same as other people to the renderer. `characters` are the loaded characters by their id.
 * A dog in the list is { animal: 'dog' }. It walks like the others, and `animal` of the result is its Dog.
 */
export function createMembers({ members }, characters, random) {
  return members.map(({ animal, id, size, height, look, width = 1, walk = 'walk_a', hold, pose, ...place }) => {
    if (animal) return { ...place, animal: new Dog(random), scale: 1, width: 1, x: 0, y: 0, z: 0, heading: 0, speed: 0 }
    const character = characters.get(id)
    const acts = pose ? { walk: pose, idle: pose } : hold ? { walk: `walk-${hold}`, idle: `idle-${hold}` } : { walk, idle: 'idle_a' }
    // Full hands stay as they are while somebody talks.
    acts.talk = pose || hold ? acts.idle : character.acts?.talk?.[0] ?? acts.idle
    return {
      character, acts, look, ...place,
      // `isGuest` keeps the crowd from changing the face or the clothes.
      isGuest: true,
      scale: size ?? height / character.height,
      width,
      motion: createMotion(acts.walk, random() * character.clips[acts.walk].duration),
      x: 0, y: 0, z: 0, heading: 0, speed: 0,
    }
  })
}

/** Makes the clothes of a group in steps, because each one takes some milliseconds. `dress` of a member lists the steps, and a long one is a generator. `people` come from createMembers(). */
export function* dressMembers(outfit, { members, dress }, people) {
  for (const [i, member] of members.entries()) {
    for (const step of member.dress ?? []) {
      const parts = step(outfit, outfit.wearers[i])
      if (parts?.next) yield* parts
      yield
    }
  }
  dress?.(outfit, people)
}
