import { ACROSS, CELL, CELLS, REACH } from './Markings.js'

/**
 * Paint on the ground, calculated from the strokes of Markings.js. Each pixel gets the share of its area that is
 * painted, so an edge is sharp at 2 m and a row of bars becomes an even grey at 100 m.
 */
export const PAINT = /* glsl */ `
  uniform highp sampler2D marks;
  vec4 markAt( int i ) { return texelFetch( marks, ivec2( i % ${ACROSS}, i / ${ACROSS} ), 0 ); }
  /** Share of [ x - f / 2, x + f / 2 ] that lies in [ low, high ]. */
  float within( float x, float f, float low, float high ) {
    return max( 0.0, min( x + 0.5 * f, high ) - max( x - 0.5 * f, low ) ) / f;
  }
  /** Painted metres of a row of bars from 0 to x. */
  float bars( float x, float period, float on ) { return floor( x / period ) * on + min( mod( x, period ), on ); }
  /** 'p' is a place in the tile, and 'px' and 'py' are the steps to the next pixels. */
  float paintAt( vec2 p, vec2 px, vec2 py ) {
    ivec2 cell = clamp( ivec2( floor( p / ${CELL.toFixed(1)} ) ), ivec2( 0 ), ivec2( ${CELLS - 1} ) );
    vec4 list = markAt( cell.y * ${CELLS} + cell.x );
    int first = int( list.x ), count = int( list.y );
    float paint = 0.0;
    for ( int i = 0; i < count; i ++ ) {
      vec4 ends = markAt( first + i * 2 );
      vec4 form = markAt( first + i * 2 + 1 );
      vec2 way = ends.zw - ends.xy;
      float size = length( way );
      way /= size;
      vec2 q = p - ends.xy;
      vec2 at = vec2( dot( q, way ), way.x * q.y - way.y * q.x );
      vec2 f = abs( vec2( dot( px, way ), way.x * px.y - way.y * px.x ) ) + abs( vec2( dot( py, way ), way.x * py.y - way.y * py.x ) ) + 1e-4;
      // A cell knows only the strokes near to it, so a pixel must not look farther.
      vec2 g = min( f, ${(2 * REACH).toFixed(1)} );
      float wide = form.x;
      float on = 1.0;
      if ( form.y > 0.0 ) {
        float s = at.x + form.w;
        on = ( bars( s + 0.5 * f.x, form.y, form.z ) - bars( s - 0.5 * f.x, form.y, form.z ) ) / f.x;
      } else wide = mix( form.x, form.z, clamp( at.x / size, 0.0, 1.0 ) );
      paint += on * within( at.x, g.x, 0.0, size ) * within( at.y, g.y, - wide, wide );
    }
    return min( paint, 1.0 );
  }
`
