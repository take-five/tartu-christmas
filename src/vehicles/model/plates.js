import * as THREE from 'three'

const GLYPHS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'
const [WIDE, HIGH, COLUMNS, ROWS] = [40, 64, 12, 3]

/** One picture with all digits and letters. The shader puts the text of each plate together. */
export function createGlyphs() {
  const canvas = Object.assign(document.createElement('canvas'), { width: WIDE * COLUMNS, height: HIGH * ROWS })
  const context = canvas.getContext('2d')
  Object.assign(context, { font: '700 62px "Arial Narrow", Arial, sans-serif', textAlign: 'center', textBaseline: 'middle', fillStyle: '#fff' })
  context.fillRect(0, 0, 0, 0)
  for (const [i, glyph] of [...GLYPHS].entries()) {
    context.save()
    context.translate(((i % COLUMNS) + 0.5) * WIDE, (Math.floor(i / COLUMNS) + 0.54) * HIGH)
    context.scale(Math.min(1, (WIDE - 6) / context.measureText(glyph).width), 1)
    context.fillText(glyph, 0, 0)
    context.restore()
  }
  const texture = new THREE.CanvasTexture(canvas)
  return Object.assign(texture, { minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4 })
}

/** Light of a plate at `at`, where x and y go from 0 to 1. `text` is the number of the digits and of the letters. */
export const PLATE_SHADER = /* glsl */ `
  uniform sampler2D glyphs;
  vec3 plateAt( vec2 at, vec2 text ) {
    if ( at.x < 0.085 ) return vec3( 0.01, 0.03, 0.22 );
    float x = ( at.x - 0.125 ) / 0.13;
    bool letters = x > 3.25;
    if ( letters ) x -= 0.42;
    float slot = floor( x );
    if ( x < 0.0 || x >= 6.0 || ( ! letters && slot > 2.5 ) || ( letters && slot < 2.5 ) ) return vec3( 0.7 );
    float place = letters ? 5.0 - slot : 2.0 - slot;
    float base = letters ? 26.0 : 10.0;
    float glyph = mod( floor( ( letters ? text.y : text.x ) / pow( base, place ) + 0.001 ), base ) + ( letters ? 10.0 : 0.0 );
    vec2 cell = vec2( mod( glyph, ${COLUMNS}.0 ) + fract( x ), ${ROWS}.0 - floor( glyph / ${COLUMNS}.0 ) - 1.0 + clamp( ( at.y - 0.12 ) / 0.76, 0.0, 1.0 ) );
    float ink = textureGrad( glyphs, cell / vec2( ${COLUMNS}.0, ${ROWS}.0 ), dFdx( at ) * vec2( 0.6, 0.0 ), dFdy( at ) * vec2( 0.0, 0.4 ) ).a;
    return vec3( mix( 0.7, 0.01, ink ) );
  }
`
