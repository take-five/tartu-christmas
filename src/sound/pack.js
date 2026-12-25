/**
 * Reads public/sound.bin, which tools/sound/build.py writes. Returns the sounds by name, each with its encoded `data`.
 * A loop has `loop`, its start and end in seconds. A row of short sounds has `row`: { count, every, lead, length }.
 */
export function unpack(buffer) {
  const size = new DataView(buffer).getUint32(0, true)
  const start = 4 + size
  const index = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, size)))
  return new Map(index.map(({ name, at, size: bytes, ...rest }) => [name, { ...rest, data: buffer.slice(start + at, start + at + bytes) }]))
}

/** The bytes of a sound that is loaded only when the player comes near. */
export async function fetchSound(file) {
  const response = await fetch(`./${file}`)
  if (!response.ok) throw new Error(`${file} is missing (${response.status})`)
  return response.arrayBuffer()
}

/** The browser decodes outside the main thread. */
export async function decode(context, pack) {
  const sounds = new Map()
  for (const [name, { data, ...rest }] of pack) sounds.set(name, { ...rest, buffer: await context.decodeAudioData(data) })
  return sounds
}
