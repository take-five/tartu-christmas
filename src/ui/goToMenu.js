/**
 * Menu with the places, in groups. The key G or its button opens it, and choosing a place closes it.
 * Returns `show(index)`, which resolves when the place is loaded.
 */
export function createGoToMenu(views, open) {
  const button = document.querySelector('#go-to')
  const panel = document.querySelector('#places')
  const items = views.map((view, i) => {
    const item = Object.assign(document.createElement('button'), { type: 'button', textContent: view.name })
    item.addEventListener('click', () => show(i))
    return item
  })
  for (const [name, group] of Map.groupBy(views.keys(), (i) => views[i].group)) {
    const section = document.createElement('section')
    section.append(Object.assign(document.createElement('h2'), { textContent: name }), ...group.map((i) => items[i]))
    panel.append(section)
  }

  const toggle = (isOpen) => {
    panel.hidden = !isOpen
    button.setAttribute('aria-expanded', isOpen)
    // A mouse that is locked to the game cannot reach the menu.
    if (isOpen) document.exitPointerLock?.()
    // The keys for walking belong to the game again when the menu is closed.
    if (!isOpen) document.activeElement?.blur()
  }
  const show = (i) => {
    items.forEach((item, k) => item.toggleAttribute('aria-current', k === i))
    toggle(false)
    return open(views[i])
  }
  button.addEventListener('click', () => toggle(panel.hidden))
  addEventListener('keydown', (e) => {
    if (e.code === 'KeyG' && !e.repeat && !e.metaKey && !e.ctrlKey) toggle(panel.hidden)
    if (e.code === 'Escape' && !panel.hidden) toggle(false)
  })
  addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !e.target.closest('#menu')) toggle(false)
  })
  return show
}
