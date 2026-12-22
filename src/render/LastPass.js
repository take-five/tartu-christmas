import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'

/**
 * Adds the glow and finishes the picture: tone mapping, dark corners and a little grain.
 * One pass does it all, because each full-screen pass costs time and power.
 */
export class LastPass extends OutputPass {
  constructor(glow) {
    super()
    // The composer must draw the city into the same target each time. A swap would give it the one without depth.
    this.needsSwap = false
    Object.assign(this.uniforms, { glow: { value: glow }, time: { value: 0 } })
    this.material.fragmentShader = /* glsl */ `
      precision highp float;
      uniform sampler2D tDiffuse, glow;
      uniform float time;
      #include <tonemapping_pars_fragment>
      #include <colorspace_pars_fragment>
      varying vec2 vUv;
      void main() {
        vec3 light = texture2D( tDiffuse, vUv ).rgb + texture2D( glow, vUv ).rgb;
        vec3 c = sRGBTransferOETF( vec4( ACESFilmicToneMapping( light ), 1.0 ) ).rgb;
        vec2 d = vUv - 0.5;
        c *= 1.0 - dot( d, d ) * 0.55;
        float grain = fract( sin( dot( gl_FragCoord.xy + time, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 );
        gl_FragColor = vec4( c + ( grain - 0.5 ) * 0.014, 1.0 );
      }`
  }
}
