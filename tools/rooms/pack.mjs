// node tools/rooms/pack.mjs <work folder> [quality]
// Turns the light of bake.py into public/rooms/<name>.webp and <name>.bin.gz. Needs the program cwebp.
import { execFileSync } from 'node:child_process'
import { mkdir, readFile, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const [work, quality = '88'] = process.argv.slice(2)
const out = fileURLToPath(new URL('../../public/rooms/', import.meta.url))
const { name, mark, side, brightest, kind } = JSON.parse(await readFile(join(work, 'room.json')))
const floats = async (file) => new Float32Array((await readFile(join(work, file))).buffer.slice(0))
/** From 0 to 1, as baked.js reads it. */
const root = (light) => Math.sqrt(Math.min(1, Math.max(0, light) / brightest))

await mkdir(out, { recursive: true })
const texels = await floats('texture.bin')
const picture = Buffer.concat([Buffer.from(`P6\n${side} ${side}\n255\n`), Buffer.from(Uint8Array.from(texels, (v) => Math.round(root(v) * 255)))])
await writeFile(join(work, 'light.ppm'), picture)
execFileSync('cwebp', ['-quiet', '-q', quality, '-m', '6', '-sharp_yuv', join(work, 'light.ppm'), '-o', join(out, `${name}.webp`)])

const [light, uv, glow] = [await floats('corners.bin'), await floats('uv.bin'), await readFile(join(work, 'glow.bin'))]
const corners = new Uint16Array((light.length / 3) * 4)
for (let i = 0; i < corners.length / 4; i++) {
  const onTexture = uv[i * 2] >= 0
  if (glow[i]) {
    corners.set([0, 0, 0, kind.lamps * 65535], i * 4)
    continue
  }
  // 8 bits are enough for a colour, and the file is smaller with them.
  const values = onTexture ? [uv[i * 2], uv[i * 2 + 1], 0, kind.texture] : [...light.slice(i * 3, i * 3 + 3)].map((v) => Math.round(root(v) * 255) / 255).concat(kind.corner)
  corners.set(values.map((v) => Math.round(v * 65535)), i * 4)
}
await writeFile(join(out, `${name}.bin.gz`), gzipSync(Buffer.from(corners.buffer), { level: 9 }))
// A test compares the mark with the present form of the room.
const marks = new URL('marks.json', import.meta.url)
const known = JSON.parse(await readFile(marks).catch(() => '{}'))
await writeFile(marks, `${JSON.stringify({ ...known, [name]: mark }, null, 2)}\n`)
for (const file of [`${name}.webp`, `${name}.bin.gz`]) console.log(file, (await stat(join(out, file))).size)
