import { WAKE_PARS, wakeUniforms } from './shader.js'

/** Hoar frost on walls, wood, cloth and metal of the frozen town. It grows from the ground and on what looks up, and goes with the wave. */
export const FROST = /* glsl */ `
  float cold = 1.0 - awakeAt( vWPos.xz );
  if ( cold > 0.001 ) {
    float up = inverseTransformDirection( normal, viewMatrix ).y;
    vec2 at = vWPos.xz * 1.7 + vWPos.y * vec2( 1.1, 1.4 );
    // From afar the small crystals are smaller than a pixel.
    float away = length( vViewPosition );
    float small = away < 60.0 ? mix( vnoise( at * 5.3 ), 0.5, smoothstep( 25.0, 60.0, away ) ) : 0.5;
    float hoar = smoothstep( 0.35, 0.8, vnoise( at ) * 0.6 + small * 0.4 + 0.3 * max( up, 0.0 ) );
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.52, 0.64, 0.88 ), cold * ( 0.16 + 0.5 * hoar ) );
    float rim = 1.0 - abs( dot( normal, normalize( vViewPosition ) ) );
    totalEmissiveRadiance += vec3( 0.05, 0.09, 0.2 ) * cold * rim * rim;
  }`

/** Ice flowers that grow from the edge of a pane: a stem with side branches in each. `along` and `up` are metres along the edge and away from it. */
export const FERNS = /* glsl */ `
  float fernAt( float along, float up, float seed ) {
    float bent = along * 5.5 + 0.45 * sin( up * 9.0 + seed * 40.0 ) + seed * 7.0;
    float side = abs( fract( bent ) - 0.5 ) * 2.0;
    float high = 0.14 + 0.5 * hash21( vec2( floor( bent ) * 0.37 + 3.0, seed * 9.1 ) );
    float whole = smoothstep( 0.0, 0.1, high * ( 1.0 - side * side ) - up );
    // The side branches lean up like those of a feather. From afar they are one grey.
    float turns = ( up - side * 0.075 ) / 0.034;
    float branch = mix( 0.5 + 0.5 * cos( 6.2832 * turns ), 0.5, smoothstep( 0.2, 0.6, fwidth( up ) / 0.034 ) );
    return whole * mix( 0.3 + 0.55 * branch, 1.0, 1.0 - smoothstep( 0.0, 0.16, side ) );
  }`

/** The windows go on one by one, and frost covers the panes before that. */
export const WINDOW_WAKE = /* glsl */ `
  {
    vec4 wake = wakeOf( vWPos.xz, fract( vWin.z * 17.3 ) * 7.0 );
    totalEmissiveRadiance *= wake.x * ( 1.0 + 1.6 * flareOf( wake ) );
    float cold = 1.0 - wake.x;
    if ( cold > 0.001 ) {
      vec2 rim = min( vPane, 1.0 - vPane ) * vWin.xy;
      vec2 at = vPane * vWin.xy;
      float frost = cold * max( 0.6 * smoothstep( 0.3, 0.0, min( rim.x, rim.y ) ), max(
        fernAt( at.x, rim.y, vWin.z + step( 0.5, vPane.y ) * 0.37 ), fernAt( at.y, rim.x, vWin.z + 0.19 + step( 0.5, vPane.x ) * 0.41 ) ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.56, 0.85 ), frost * 0.75 );
      roughnessFactor = mix( roughnessFactor, 0.7, frost );
      totalEmissiveRadiance += vec3( 0.012, 0.022, 0.06 ) * cold;
    }
  }`

function swapIn(material, part, from, to) {
  if (!material[part].includes(from)) throw new Error(`The sleep of the town expects "${from}" in the shader of the bulbs`)
  material[part] = material[part].replace(from, () => to)
}

/** Bulbs, halos and smoke of the material from look.js. Smoke comes only from houses that are awake. */
export function dressBulbsForWake(material) {
  Object.assign(material.uniforms, wakeUniforms)
  swapIn(material, 'vertexShader', 'void main() {', `${WAKE_PARS}\nvoid main() {`)
  swapIn(material, 'vertexShader', 'vColor = color *', `
      vec4 wake = wakeOf( position.xz, vSoft > 0.5 ? 0.0 : phase * 5.0 );
      // Beside a lamp that burns in the frozen town some small bulbs still glow.
      float weak = phase < 0.3 && wake.x < 0.999 ? 0.45 * smoothstep( 0.2, 0.7, guideAt( position.xz, 1.0 ) ) : 0.0;
      float lit = ( shape.y >= 3.0 ? litAt( position.xz ) : max( wake.x, weak ) ) * climbAt( position, 0.0 );
      vColor = lit * ( 1.0 + 1.5 * ( 1.0 - vSoft ) * flareOf( wake ) ) * color *`)
}

/** Lamp glass, clocks and stars. In the frozen town they are pale glass. */
export function dressGlow(material) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, wakeUniforms)
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vPlace;\nvoid main() {')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvPlace = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', () => `varying vec3 vPlace;\n${WAKE_PARS}\nvoid main() {`)
      .replace('#include <color_fragment>', /* glsl */ `#include <color_fragment>
        {
          float lit = litAt( vPlace.xz ) * climbAt( vPlace, 0.0 );
          float pale = min( 1.0, dot( diffuseColor.rgb, vec3( 0.33 ) ) );
          diffuseColor.rgb = mix( vec3( 0.1, 0.17, 0.36 ) * pale, diffuseColor.rgb * ( 1.0 + 0.6 * flareOf( wakeOf( vPlace.xz, 0.0 ) ) ), lit );
        }`)
  }
  material.customProgramCacheKey = () => 'globe glow'
}
