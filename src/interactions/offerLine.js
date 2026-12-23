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
  const key = Object.assign(document.createElement('span'), { className: 'key', textContent: 'E: ' })
  let shown = ''
  return () => {
    interactions.update()
    const text = interactions.current?.text ?? ''
    if (shown === text) return
    shown = text
    line.replaceChildren(...(text ? [key, text] : []))
    line.hidden = !text
  }
}
