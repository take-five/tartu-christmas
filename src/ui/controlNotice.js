/** Milliseconds that the words about a free cursor stay. */
const STAYS = 8000

export function noticeOf({ isBlurred, lostAt }, now) {
  if (isBlurred) return 'The page does not get your keys now. Click the picture to go on.'
  if (lostAt !== null && now - lostAt < STAYS) return 'The cursor is free. Click the picture to look around again, or turn with Q and R.'
  return ''
}

/** Tells the player how to get the control back. Returns a function to call in each frame. */
export function createControlNotice(cursor) {
  const line = document.querySelector('#control')
  // The page itself frees the cursor for a menu or a panel.
  const isBusy = () => document.querySelector('#places:not([hidden]), #lines:not([hidden]), dialog[open]')
  let shown = ''
  return () => {
    let text = noticeOf(cursor, performance.now())
    if (text && isBusy()) text = ''
    if (text === shown) return
    shown = line.textContent = text
  }
}
