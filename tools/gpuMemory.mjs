/** Bytes of a texture or renderbuffer. Each mipmap level halves the sides. */
export function storageBytes(texelBytes, width, height, { levels = 1, layers = 1, samples = 1 } = {}) {
  let texels = 0
  for (let i = 0; i < levels; i++) texels += Math.max(1, width >> i) * Math.max(1, height >> i)
  return texels * layers * samples * texelBytes
}

/**
 * Runs in the page before its scripts. Browsers do not report GPU memory, and
 * the scene graph does not contain the render targets of the composer. The
 * WebGL allocation calls contain both. The canvas itself is not counted.
 */
function trackGpuMemory() {
  const gl = WebGL2RenderingContext.prototype
  const texelBytes = new Map(
    Object.entries({
      1: ['R8', 'R8UI'],
      2: ['RG8', 'R16F', 'DEPTH_COMPONENT16'],
      4: ['RGBA', 'RGBA8_SNORM', 'RGB8', 'RGBA8', 'SRGB8', 'SRGB8_ALPHA8', 'RGB10_A2', 'R11F_G11F_B10F', 'RGB9_E5', 'RG16F', 'R32F', 'R32UI', 'R32I', 'DEPTH_COMPONENT24', 'DEPTH_COMPONENT32F', 'DEPTH24_STENCIL8'],
      8: ['RGBA16F', 'RG32F', 'DEPTH32F_STENCIL8'],
      16: ['RGBA32F', 'RGBA32UI', 'RGBA32I'],
    }).flatMap(([bytes, names]) => names.map((name) => [gl[name], Number(bytes)])),
  )
  const unknownFormats = new Set()
  const sizeOf = (format, ...size) => {
    if (!texelBytes.has(format)) unknownFormats.add(`0x${format.toString(16)}`)
    return storageBytes(texelBytes.get(format) ?? 0, ...size)
  }

  // Each object has slots, because texImage2D allocates one face and level at a time.
  const live = { buffers: new Map(), textures: new Map(), renderbuffers: new Map() }
  const record = (kind, object, slot, bytes) => {
    if (!live[kind].has(object)) live[kind].set(object, new Map())
    live[kind].get(object).set(slot, bytes)
  }
  const isFace = (target) => target >= gl.TEXTURE_CUBE_MAP_POSITIVE_X && target <= gl.TEXTURE_CUBE_MAP_NEGATIVE_Z
  const BINDING = {
    [gl.ARRAY_BUFFER]: gl.ARRAY_BUFFER_BINDING,
    [gl.ELEMENT_ARRAY_BUFFER]: gl.ELEMENT_ARRAY_BUFFER_BINDING,
    [gl.UNIFORM_BUFFER]: gl.UNIFORM_BUFFER_BINDING,
    [gl.PIXEL_PACK_BUFFER]: gl.PIXEL_PACK_BUFFER_BINDING,
    [gl.PIXEL_UNPACK_BUFFER]: gl.PIXEL_UNPACK_BUFFER_BINDING,
    [gl.COPY_READ_BUFFER]: gl.COPY_READ_BUFFER_BINDING,
    [gl.COPY_WRITE_BUFFER]: gl.COPY_WRITE_BUFFER_BINDING,
    [gl.TRANSFORM_FEEDBACK_BUFFER]: gl.TRANSFORM_FEEDBACK_BUFFER_BINDING,
    [gl.TEXTURE_2D]: gl.TEXTURE_BINDING_2D,
    [gl.TEXTURE_3D]: gl.TEXTURE_BINDING_3D,
    [gl.TEXTURE_2D_ARRAY]: gl.TEXTURE_BINDING_2D_ARRAY,
    [gl.TEXTURE_CUBE_MAP]: gl.TEXTURE_BINDING_CUBE_MAP,
  }
  const bound = (context, target) => context.getParameter(BINDING[isFace(target) ? gl.TEXTURE_CUBE_MAP : target])

  const after = (name, count) => {
    const original = gl[name]
    gl[name] = function (...args) {
      const result = original.apply(this, args)
      count(this, ...args)
      return result
    }
  }
  after('bufferData', (context, target, data) => record('buffers', bound(context, target), 0, data?.byteLength ?? data ?? 0))
  after('texStorage2D', (context, target, levels, format, width, height) =>
    record('textures', bound(context, target), 'storage', sizeOf(format, width, height, { levels, layers: target === gl.TEXTURE_CUBE_MAP ? 6 : 1 })))
  after('texStorage3D', (context, target, levels, format, width, height, layers) =>
    record('textures', bound(context, target), 'storage', sizeOf(format, width, height, { levels, layers })))
  after('texImage2D', (context, target, level, format, ...rest) => {
    const [width, height] = rest.length > 3 ? rest : [rest[2].width, rest[2].height]
    record('textures', bound(context, target), `${target}:${level}`, sizeOf(format, width, height))
  })
  after('texImage3D', (context, target, level, format, width, height, layers) =>
    record('textures', bound(context, target), `${target}:${level}`, sizeOf(format, width, height, { layers })))
  after('generateMipmap', (context, target) => {
    const slots = live.textures.get(bound(context, target))
    if (!slots || slots.has('storage')) return
    const base = [...slots].filter(([slot]) => String(slot).endsWith(':0')).reduce((sum, [, bytes]) => sum + bytes, 0)
    slots.set('mipmaps', base / 3)
  })
  after('renderbufferStorage', (context, target, format, width, height) =>
    record('renderbuffers', context.getParameter(gl.RENDERBUFFER_BINDING), 0, sizeOf(format, width, height)))
  after('renderbufferStorageMultisample', (context, target, samples, format, width, height) =>
    record('renderbuffers', context.getParameter(gl.RENDERBUFFER_BINDING), 0, sizeOf(format, width, height, { samples: Math.max(1, samples) })))
  after('deleteBuffer', (context, object) => live.buffers.delete(object))
  after('deleteTexture', (context, object) => live.textures.delete(object))
  after('deleteRenderbuffer', (context, object) => live.renderbuffers.delete(object))

  window.gpuMemory = () => {
    const total = (kind) => [...live[kind].values()].flatMap((slots) => [...slots.values()]).reduce((a, b) => a + b, 0)
    return { buffers: total('buffers'), textures: total('textures'), renderbuffers: total('renderbuffers'), unknownFormats: [...unknownFormats] }
  }
}

/** Source text, because the page cannot import this module before its own scripts run. */
export const GPU_MEMORY_SCRIPT = `(() => {\n${storageBytes}\n(${trackGpuMemory})()\n})()`
