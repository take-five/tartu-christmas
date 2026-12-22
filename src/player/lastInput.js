const INPUTS = ['keydown', 'pointerdown', 'pointermove', 'wheel']

/** Remembers when the player last used the page. Returns a function that gives this time in milliseconds. */
export function watchInput(isHeld) {
  let last = performance.now()
  for (const type of INPUTS) addEventListener(type, () => { last = performance.now() }, { passive: true })
  // Nobody uses the page after a change to another window, until the pointer moves over it again.
  addEventListener('blur', () => { last = -Infinity })
  // A key or a finger that stays down can send no new events.
  return () => (isHeld() ? performance.now() : last)
}
