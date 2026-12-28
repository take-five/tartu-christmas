/** The first code of the page. Without `?city` or `?globe` in the address it asks which world to open, before anything of a world is loaded. */
const asked = new URLSearchParams(location.search)

if (asked.has('city') || asked.has('globe')) {
  import('./main.js').catch((error) => {
    console.error(error)
    document.querySelector('#status').textContent = `The scene could not start: ${error.message}`
  })
} else {
  // Other options in the address, such as `?stats`, stay for the chosen world.
  for (const link of document.querySelectorAll('#choice a')) link.search += location.search.replace('?', '&')
  document.querySelector('#choice').hidden = false
  document.body.classList.add('choosing')
}
