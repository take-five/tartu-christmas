import { RISE, SINK } from '../Walker.js'
import { REACH } from './Fingers.js'

/** Shows the stick and the buttons Up and Down while the player uses a touch screen. Returns a function to call in each frame. */
export function createTouchControls(walker) {
  const [stick, knob, up, down] = ['#stick', '#stick i', '#up', '#down'].map((name) => document.querySelector(name))
  const use = (isTouch) => document.body.classList.toggle('touch', isTouch)
  use(matchMedia('(pointer: coarse)').matches)
  // Some laptops have both a mouse and a touch screen.
  addEventListener('pointerdown', (e) => use(e.pointerType === 'touch'), true)
  for (const [button, key] of [[up, RISE], [down, SINK]]) {
    button.addEventListener('pointerdown', () => walker.held.add(key))
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) button.addEventListener(type, () => walker.held.delete(key))
    // A long touch would open the menu of the browser.
    button.addEventListener('contextmenu', (e) => e.preventDefault())
  }
  walker.wheel = () => {
    const { left, top, width, height } = stick.getBoundingClientRect()
    return width ? [left + width / 2, top + height / 2] : null
  }
  return () => {
    const { fingers, free, seat } = walker
    const { classList } = document.body
    classList.toggle('flying', free)
    classList.toggle('seated', Boolean(seat))
    const held = fingers.stick
    stick.classList.toggle('held', Boolean(held))
    stick.classList.toggle('runs', fingers.runs)
    if (!held) return void (knob.style.transform = '')
    const [x, y] = [held.at[0] - held.from[0], held.at[1] - held.from[1]]
    const k = Math.min(1, (REACH * 1.4) / (Math.hypot(x, y) || 1))
    knob.style.transform = `translate(${x * k}px, ${y * k}px)`
  }
}
