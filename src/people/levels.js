export const NEAREST = 20
export const MIDDLE = 40
/** A person is 7 pixels high at this distance. */
export const FAR = 160
/** From this distance on people become transparent, so nobody appears or disappears at once. */
export const FADE = 128

// A person counts as a little nearer while a better level is in use. Without
// this, two people at the same distance would swap levels in every frame.
const KEEP = [0.85, 0.95, 1]

/** Sets `level` on every person (-1 is not drawn) and returns those to draw. A person or a character with `steps` gets a simpler level already from these two distances. At most `detailed` people get the best level, and those beyond `middle` metres the simplest one. */
export function pickLevels(people, eye, sees, detailed = NEAREST, middle = MIDDLE) {
  const drawn = []
  for (const p of people) {
    const distance = Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z)
    if (distance > FAR || !sees(p)) {
      p.level = -1
      continue
    }
    p.reach = distance * (KEEP[p.level] ?? 1)
    drawn.push(p)
  }
  drawn.sort((a, b) => a.reach - b.reach)
  drawn.forEach((p, i) => {
    const [first, second] = p.steps ?? p.character?.steps ?? [Infinity, middle]
    p.level = p.reach >= Math.min(second, middle) ? 2 : i < detailed && p.reach < first ? 0 : 1
  })
  return drawn
}
