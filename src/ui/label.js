/** Writes the text of a button with the name of its key, for example 'Sound on (M)'. The page hides the key on a touch screen. */
export function label(button, text, key) {
  button.replaceChildren(text, Object.assign(document.createElement('span'), { className: 'key', textContent: ` (${key})` }))
}
