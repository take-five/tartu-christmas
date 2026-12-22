/** Buttons and number keys for the views. Returns `show(index)`, which resolves when the place is loaded. */
export function createViewButtons(views, open) {
  const bar = document.querySelector('#views')
  const show = (i) => {
    ;[...bar.children].forEach((b, k) => b.setAttribute('aria-pressed', k === i))
    return open(views[i])
  }
  views.forEach((view, i) => {
    const button = Object.assign(document.createElement('button'), { type: 'button', textContent: view.name })
    button.addEventListener('click', () => show(i))
    bar.append(button)
  })
  // Key 0 is the tenth view.
  addEventListener('keydown', (e) => {
    const i = e.key === '0' ? 9 : Number(e.key) - 1
    if (views[i]) show(i)
  })
  return show
}
