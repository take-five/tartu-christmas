/**
 * What the ice of the river has in it and on it at `p`. The ice and the fish below it both use this, because the cracks and the snow must lie over a fish.
 * It needs the noise of LightField. `below` is how far a thing 1 m deeper moves against the surface.
 */
export const ICE_LAYERS = /* glsl */ `
  /** Thin lines between cells of ice. */
  float crackAt( vec2 p, float wide ) {
    p += 0.8 * vec2( vnoise( p * 0.9 ), vnoise( p * 0.9 + 9.0 ) );
    float a = abs( vnoise( p * 0.33 ) - 0.5 ), b = abs( vnoise( p * 0.21 + 17.0 ) - 0.5 );
    return max( 1.0 - smoothstep( 0.0, wide, a ), 1.0 - smoothstep( 0.0, wide * 0.7, b ) );
  }
  struct Ice { float cloud, wide, deep, cut, marks, drift; };
  Ice iceAt( vec2 p, vec2 below, float away, float shore ) {
    Ice ice;
    float near = 1.0 - smoothstep( 60.0, 160.0, away );
    ice.cloud = fbm( ( p + below * 0.5 ) * 0.16 );
    ice.wide = near * crackAt( p + below * 0.45, 0.02 );
    ice.deep = near * crackAt( ( p + below * 1.1 ) * 1.4 + 40.0, 0.035 );
    ice.cut = near * crackAt( p * 0.6 + 80.0, 0.009 );
    float marks = 0.0;
    for ( int i = 0; i < 3; i ++ ) {
      float a = float( i ) * 1.13 + 0.4;
      vec2 q = mat2( cos( a ), - sin( a ), sin( a ), cos( a ) ) * p;
      float l = ( q.y + sin( q.x * 0.21 + a * 3.0 ) * 2.2 ) * 1.7;
      marks += ( 1.0 - smoothstep( 0.0, 0.03 + fwidth( l ), abs( fract( l ) - 0.5 ) ) ) * step( 0.62, hash21( vec2( floor( l ), float( i ) ) ) ) * smoothstep( 0.4, 0.7, vnoise( vec2( q.x * 0.22, floor( l ) ) ) );
    }
    ice.marks = min( 1.0, marks ) * ( 1.0 - smoothstep( 14.0, 45.0, away ) );
    float fine = fbm( p * 1.3 );
    ice.drift = smoothstep( 0.58, 0.7, fbm( vec2( p.x * 0.05 + p.y * 0.03, p.y * 0.13 - p.x * 0.05 ) + 5.0 ) + 0.16 * ( fine - 0.5 ) + 0.5 * shore );
    return ice;
  }`
