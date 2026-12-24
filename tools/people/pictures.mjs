// Makes one picture with published and built people side by side. Usage: node pictures.mjs <work folder> <out.png> <level 0 to 2> <id> ...
import { createReadStream, existsSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join } from 'node:path'
import { chromium } from 'playwright-core'
import { PARTS } from './cells.mjs'

const [work, out, level, ...ids] = process.argv.slice(2)
const root = new URL('../../', import.meta.url).pathname
const TYPES = { '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.webp': 'image/webp' }

const server = createServer(({ url }, response) => {
  if (url === '/parts.js') return response.writeHead(200, { 'content-type': TYPES['.js'] }).end(`export const PARTS = ${JSON.stringify(PARTS)}`)
  const file = url.startsWith('/built/') ? join(work, 'final', url.slice(7)) : join(root, url)
  if (!existsSync(file)) return response.writeHead(404).end()
  response.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(response)
}).listen(0, '127.0.0.1')
await new Promise((resolve) => server.once('listening', resolve))
const browser = await chromium.launch({ channel: 'chrome', args: ['--use-angle=metal', '--enable-gpu'] })
try {
  const page = await browser.newPage({ viewport: { width: 2000, height: 400 * ids.length } })
  page.on('pageerror', (error) => console.error(error.message))
  await page.goto(`http://127.0.0.1:${server.address().port}/tools/people/view.html#${encodeURIComponent(JSON.stringify({ ids, level: Number(level) }))}`)
  await page.waitForFunction(() => document.title === 'ready', null, { timeout: 60000 })
  await page.screenshot({ path: out })
} finally {
  await browser.close()
  server.close()
}
