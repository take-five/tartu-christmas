const HINT = 'Walk or fly through the centre of Tartu, inside a snow globe. W A S D to walk, Shift to run, click or drag to look, Q and R to turn. Space to take off or rise, look down to land. G for the places you can go to. E to join what the line on the screen offers. M for sound. P for the battery saver'

/** Changes the words of the page of the city. The buttons for the buses stay hidden, because no bus comes here. */
export function preparePage() {
  document.title = 'Tartu in a snow globe'
  document.querySelector('h1').textContent = 'Tartu in a snow globe'
  document.querySelector('#hint .keys').textContent = HINT
  document.querySelector('#edge').textContent = 'The glass is here.'
  const back = Object.assign(document.createElement('button'), { type: 'button', id: 'city', textContent: 'Back to the city' })
  back.addEventListener('click', () => location.assign(location.pathname))
  document.querySelector('#menu').append(' ', back)
}
