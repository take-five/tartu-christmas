/** The part of a renderer that prepares textures and shaders, with a graphics driver that is ready at once. */
export const driver = () => ({
  info: { programs: [] },
  extensions: { has: () => false },
  getContext: () => ({ fenceSync() {}, flush() {}, getSyncParameter: () => 1, UNSIGNALED: 0 }),
  initTexture() {},
  setRenderTarget() {},
  compile() {},
})
