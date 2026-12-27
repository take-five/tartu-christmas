const kept = new WeakMap()

/**
 * three.js deletes a shader program with its last material. A room or a tile that comes back would link it again, and the page
 * stands still for that time. One more user of each program keeps it. Call after each picture. There are about 100 programs.
 */
export function keepPrograms(renderer) {
  const { programs } = renderer.info
  let count = kept.get(renderer) ?? 0
  // Kept programs stay in the list, so new ones are at its end.
  for (; count < programs.length; count++) programs[count].usedTimes++
  kept.set(renderer, count)
}
