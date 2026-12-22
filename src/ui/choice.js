/** A choice of the player that the browser keeps. A page inside another page may not have a storage. Then nothing is kept. */
export const createChoice = (key) => ({
  read() {
    try { return localStorage.getItem(key) } catch { return null }
  },
  write(value) {
    try { localStorage.setItem(key, value) } catch { /* The choice lasts until the page is closed. */ }
  },
})
