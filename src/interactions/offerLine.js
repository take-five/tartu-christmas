/** Shows the offer of the moment as a button with one short line, and accepts it with E. Returns a function to call in each frame. */
export function createOfferLine(interactions) {
  const line = document.querySelector('#offer')
  line.addEventListener('click', () => {
    interactions.act()
    // The keys for walking belong to the game again.
    line.blur()
  })
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyE' || e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return
    interactions.act()
  })
  return () => {
    interactions.update()
    const text = interactions.current ? `E: ${interactions.current.text}` : ''
    if (line.textContent === text) return
    line.textContent = text
    line.hidden = !text
  }
}
