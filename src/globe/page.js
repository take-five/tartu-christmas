import { createSaverButton } from '../ui/saverButton.js'

const HINT = 'W A S D to walk, Shift to run, click or drag to look, Q and R to turn. Space to shake the globe'
const TOUCH_HINT = 'Slide your left thumb on the wheel to walk, and further to run. Slide a finger anywhere else to look around. Touch the button to shake the globe'

/** Changes the page of the city into the page of the globe. */
export function preparePage({ onShake, onSaver }) {
  document.title = 'Tartu in a snow globe'
  document.querySelector('h1').textContent = 'Tartu in a snow globe'
  document.querySelector('#hint .keys').textContent = HINT
  document.querySelector('#hint .fingers').textContent = TOUCH_HINT
  document.querySelector('#edge').textContent = 'The glass is here.'
  for (const name of ['#bus', '#phone', '#places', '#lines', '#go-to', '#ride', '#sound', '#flight', '#offer', '#carriage', '#photo', '#credits', 'footer small']) document.querySelector(name).remove()

  const shake = document.createElement('button')
  Object.assign(shake, { type: 'button', id: 'shake' })
  shake.append('Shake the globe', Object.assign(document.createElement('span'), { className: 'key', textContent: ' (Space)' }))
  // The colour of the most important button of the page, as for a ride in a bus.
  shake.style.background = '#a5232b'
  const back = document.createElement('button')
  Object.assign(back, { type: 'button', id: 'city', textContent: 'Back to the city' })
  back.addEventListener('click', () => location.assign(location.pathname))
  const menu = document.querySelector('#menu')
  menu.setAttribute('aria-label', 'Snow globe')
  menu.prepend(shake, ' ')
  menu.append(' ', back)
  shake.addEventListener('click', () => {
    onShake()
    // The keys for walking belong to the game again.
    shake.blur()
  })
  addEventListener('keydown', (e) => {
    if (e.code === 'Space' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && document.activeElement !== back) onShake()
  })
  createSaverButton(onSaver)
}
