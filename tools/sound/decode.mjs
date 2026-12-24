// node tools/sound/decode.mjs <recording> <output.s16> [<recording> <output.s16> ...]
// Decodes recordings in Chrome for pieces.py, because `afconvert` can not read Ogg. The result has 48 kHz, 16 bits and two sides.
import { readFile, writeFile } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const RATE = 48000
const PART = 6e6

/** Runs in the page and keeps the samples there, because they are too large for one message. */
async function decode([text, rate]) {
  const context = new OfflineAudioContext(2, 1, rate)
  const sound = await context.decodeAudioData(Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer)
  const sides = [sound.getChannelData(0), sound.getChannelData(sound.numberOfChannels > 1 ? 1 : 0)]
  const samples = Int16Array.from({ length: sound.length * 2 }, (_, i) => Math.max(-1, Math.min(1, sides[i % 2][i >> 1])) * 32767)
  window.samples = new Uint8Array(samples.buffer)
  return window.samples.length
}

function read([from, count]) {
  const part = window.samples.subarray(from, from + count)
  let text = ''
  for (let i = 0; i < part.length; i += 32768) text += String.fromCharCode(...part.subarray(i, i + 32768))
  return btoa(text)
}

const files = process.argv.slice(2)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage()
  for (let i = 0; i < files.length; i += 2) {
    const size = await page.evaluate(decode, [(await readFile(files[i])).toString('base64'), RATE])
    const parts = []
    for (let from = 0; from < size; from += PART) parts.push(Buffer.from(await page.evaluate(read, [from, PART]), 'base64'))
    await writeFile(files[i + 1], Buffer.concat(parts))
    console.log(files[i], `${size / 4 / RATE} s`)
  }
} finally {
  await browser.close()
}
