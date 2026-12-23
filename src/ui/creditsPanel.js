/** The panel with all sources and licences. The key C or its button opens it. The browser closes it with Esc. */
export function createCreditsPanel() {
  const button = document.querySelector('#open-credits')
  const panel = document.querySelector('#credits')
  const open = () => {
    if (panel.open) return
    // A mouse that is locked to the game cannot reach the panel.
    document.exitPointerLock?.()
    panel.showModal()
    // The focus would go to the button Close, and the keys for scrolling need the panel.
    panel.focus()
    panel.scrollTop = 0
  }
  button.addEventListener('click', open)
  // The player must not walk while the same keys scroll the text.
  panel.addEventListener('keydown', (e) => e.stopPropagation())
  // The keys for walking belong to the game again.
  panel.addEventListener('close', () => document.activeElement?.blur())
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyC' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) open()
  })
}
