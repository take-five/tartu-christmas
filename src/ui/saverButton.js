import { createChoice } from './choice.js'
import { label } from './label.js'

/** Button and key P for the battery saver. Calls `onChange` with the state, also at the start. */
export function createSaverButton(onChange) {
  const button = document.querySelector('#saver')
  const choice = createChoice('tartu-saver')
  let isOn = choice.read() === 'on'
  const show = () => {
    label(button, isOn ? 'Battery saver on' : 'Battery saver off', 'P')
    onChange(isOn)
  }
  const toggle = () => {
    isOn = !isOn
    choice.write(isOn ? 'on' : 'off')
    show()
  }
  button.addEventListener('click', () => {
    toggle()
    // The keys for walking belong to the game again.
    button.blur()
  })
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) toggle()
  })
  show()
}
