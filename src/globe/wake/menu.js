/** Two buttons beside the others: one for somebody who wants the whole town with its lamps, and one to begin again. */
export function createWakeMenu(wake) {
  const button = (id, textContent, act) => {
    const made = Object.assign(document.createElement('button'), { type: 'button', id, textContent })
    made.addEventListener('click', () => {
      act()
      // The keys for walking belong to the game again.
      made.blur()
    })
    document.querySelector('#menu').append(' ', made)
    return made
  }
  const all = button('wake-all', 'Wake everything', () => wake.wakeAll())
  const again = button('freeze', 'Freeze again', () => wake.freeze())
  const show = () => {
    all.hidden = wake.isAllAwake
    again.hidden = !wake.stages.some((stage) => wake.has(stage))
  }
  for (const event of ['ring', 'done', 'change']) wake.on(event, show)
  show()
}
