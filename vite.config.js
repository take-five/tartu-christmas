// Relative paths let the build run from any folder, including an artifact page.
// The worker of the tiles loads the code of the globe only when it needs it, and that is possible only in the format 'es'.
export default { base: './', build: { minify: false, chunkSizeWarningLimit: 2500 }, worker: { format: 'es' } }
