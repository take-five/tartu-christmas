/** Button and key M to switch the sound off and on. */
export function createSoundButton(sound) {
  const button = document.querySelector('#sound')
  const show = () => {
    button.textContent = sound.isOn ? 'Sound on (M)' : 'Sound off (M)'
  }
  const toggle = () => {
    sound.toggle()
    show()
  }
  button.addEventListener('click', () => {
    toggle()
    // The keys for walking belong to the game again.
    button.blur()
  })
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) toggle()
  })
  show()
}
