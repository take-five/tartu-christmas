/** The room behind a window of a home, with curtains and things on the sill. The seed gives all of it. */
export const HOME_VIEW = /* glsl */ `
  vec3 homeView( vec2 at, vec3 d, vec2 size, float seed, float on, vec3 street ) {
    vec3 room = vec3( max( 1.7, size.x * 0.75 ), 1.6, 3.2 + 2.0 * fract( seed * 7.7 ) );
    vec3 p = vec3( at, 0.0 );
    p.x += ( fract( seed * 3.1 ) - 0.5 ) * 0.8;
    p.y -= 0.1;
    vec3 inv = 1.0 / ( d + vec3( 1e-5 ) );
    float tx = ( sign( d.x ) * room.x - p.x ) * inv.x;
    float ty = ( sign( d.y ) * room.y - p.y ) * inv.y;
    float tz = room.z * inv.z;
    float t = min( tx, min( ty, tz ) );
    vec3 h = p + d * t;
    vec3 wall = mix( vec3( 0.75, 0.6, 0.42 ), vec3( 0.42, 0.52, 0.5 ), fract( seed * 5.3 ) );
    wall = mix( wall, vec3( 0.62, 0.3, 0.22 ), step( 0.8, fract( seed * 37.0 ) ) );
    if ( t == ty ) wall = d.y > 0.0 ? vec3( 0.85, 0.8, 0.7 ) : vec3( 0.28, 0.17, 0.1 ) * ( 0.75 + 0.5 * step( 0.5, fract( h.x * 3.0 ) ) );
    else {
      // Furniture or shelves stand against the walls. A picture hangs above them.
      vec2 w = t == tz ? h.xy : h.zy;
      float kind = fract( seed * 29.0 );
      if ( kind < 0.35 ) {
        vec2 g = w * vec2( 4.2, 2.6 ) + seed * 40.0;
        vec2 f = fract( g );
        float books = step( 0.14, f.y ) * step( f.y, 0.35 + 0.6 * hash21( floor( g * vec2( 3.0, 1.0 ) ) ) );
        float pick = hash21( floor( g * vec2( 3.0, 1.0 ) ) + 2.0 );
        vec3 spine = mix( vec3( 0.42, 0.3, 0.2 ), 0.32 + 0.22 * cos( 6.283 * ( pick + vec3( 0.0, 0.16, 0.3 ) ) ), 0.7 ) * ( 0.6 + 0.6 * fract( pick * 7.0 ) );
        float rack = step( w.y, 0.75 );
        wall = mix( wall, mix( vec3( 0.1, 0.055, 0.03 ), spine * vec3( 0.95, 0.7, 0.5 ), books ), rack );
      } else {
        wall = mix( wall, vec3( 0.13, 0.07, 0.04 ), step( w.y, - 0.72 + 0.3 * step( 0.3, sin( w.x * 2.1 + seed * 30.0 ) ) ) );
        vec2 f = abs( w - vec2( ( kind - 0.7 ) * 2.0, 0.32 ) ) - vec2( 0.34, 0.24 );
        float frame = max( f.x, f.y );
        wall = mix( wall, frame > - 0.04 ? vec3( 0.16, 0.1, 0.05 ) : vec3( 0.3, 0.42, 0.4 ) * ( 0.6 + 0.8 * vnoise( w * 9.0 + seed * 99.0 ) ), step( frame, 0.0 ) );
      }
    }
    vec3 lamp = vec3( ( fract( seed * 11.0 ) - 0.5 ) * 1.2, 1.05, room.z * 0.5 );
    float fall = 1.0 / ( 0.5 + dot( h - lamp, h - lamp ) * 0.55 );
    vec3 tone = mix( vec3( 1.0, 0.46, 0.14 ), vec3( 1.0, 0.72, 0.42 ), fract( seed * 17.0 ) );
    vec3 inner = wall * tone * fall * 1.75;
    // The lamp itself, as a round shade.
    vec3 toLamp = lamp - p;
    float miss = length( toLamp - d * dot( toLamp, d ) );
    inner += tone * 0.7 * smoothstep( 0.17, 0.13, miss ) * step( dot( toLamp, d ), t );

    vec3 light = tone * on;
    vec3 seen = inner * on;
    vec2 q = at + d.xy * ( 0.12 / d.z );
    float low = - size.y * 0.5;

    float kind = fract( seed * 23.0 );
    float side = abs( q.x ) / ( size.x * 0.5 );
    float fold = 0.72 + 0.28 * sin( q.x * 48.0 + 2.0 * sin( q.y * 2.0 + seed * 40.0 ) );
    float cover = 0.0;
    float lace = 0.0;
    if ( kind < 0.34 ) cover = smoothstep( 0.0, 0.03, side - 0.56 - 0.07 * q.y ) ;
    else if ( kind < 0.52 ) { cover = smoothstep( 0.0, 0.02, q.y - size.y * ( 0.45 - 0.75 * fract( seed * 71.0 ) ) ); fold = 0.92; }
    else if ( kind < 0.62 ) cover = 1.0;
    else if ( kind < 0.82 ) { lace = 0.62 + 0.2 * sin( q.x * 240.0 ) * sin( q.y * 240.0 ) + 0.12 * sin( q.x * 31.0 + sin( q.y * 31.0 ) ); lace *= step( q.y, size.y * 0.12 ); }
    vec3 dye = mix( vec3( 0.82, 0.78, 0.7 ), 0.42 + 0.16 * cos( 6.283 * ( fract( seed * 83.0 ) + vec3( 0.0, 0.2, 0.4 ) ) ), step( 0.6, fract( seed * 67.0 ) ) );
    vec3 cloth = dye * fold * ( light * 0.55 + street * 0.16 );
    seen = mix( seen, cloth, cover );
    seen = mix( seen, vec3( 0.85 ) * fold * ( light * 0.6 + street * 0.16 ), lace );
    // Things on the sill. In December many homes have a candle arch or a paper star.
    float sill = q.y - low - 0.09;
    float deco = fract( seed * 131.0 );
    if ( deco < 0.24 ) {
      for ( int i = - 3; i <= 3; i ++ ) {
        float x = float( i ) * 0.078;
        float top = 0.17 + ( 3.0 - abs( float( i ) ) ) * 0.055;
        vec2 c = vec2( q.x - x, sill - top );
        seen = mix( seen, vec3( 0.75, 0.65, 0.5 ) * ( 0.35 + street * 0.15 ), step( abs( c.x ), 0.008 ) * step( abs( c.y + 0.045 ), 0.04 ) );
        seen += vec3( 1.0, 0.56, 0.2 ) * ( 3.2 * exp( - dot( c * vec2( 1.5, 1.0 ), c * vec2( 1.5, 1.0 ) ) * 9000.0 ) + 0.14 * exp( - dot( c, c ) * 160.0 ) );
      }
      float arch = abs( length( vec2( q.x, sill * 1.15 + 0.02 ) ) - 0.25 );
      seen = mix( seen, vec3( 0.2, 0.1, 0.05 ), step( arch, 0.014 ) * step( 0.0, sill ) );
    } else if ( deco < 0.36 ) {
      vec2 c = q - vec2( 0.0, size.y * 0.18 );
      float a = atan( c.x, c.y );
      float ray = abs( fract( a / 6.283 * 7.0 ) - 0.5 ) * 2.0;
      float edge = mix( 0.09, 0.21, ray );
      float inside = smoothstep( edge, edge - 0.012, length( c ) );
      vec3 paper = mix( vec3( 1.0, 0.72, 0.4 ), vec3( 0.95, 0.14, 0.07 ), step( 0.5, fract( seed * 19.0 ) ) );
      seen = mix( seen, paper * ( 0.75 + 0.45 * step( 0.5, fract( a / 6.283 * 7.0 ) ) ), inside );
    } else if ( deco < 0.6 ) {
      // A pot with a plant.
      vec2 c = q - vec2( ( fract( seed * 9.0 ) - 0.5 ) * size.x * 0.6, low + 0.09 );
      float leaf = step( length( ( c - vec2( 0.0, 0.27 ) ) * vec2( 1.0, 0.8 ) ), 0.09 + 0.07 * vnoise( vec2( atan( c.x, c.y - 0.27 ) * 3.0, seed * 40.0 ) ) );
      float pot = step( abs( c.x ), 0.05 + 0.15 * c.y ) * step( c.y, 0.14 );
      seen = mix( seen, vec3( 0.09, 0.15, 0.06 ) * ( light * 0.4 + street * 0.12 + 0.02 ), leaf );
      seen = mix( seen, vec3( 0.55, 0.25, 0.14 ) * ( light * 0.4 + street * 0.14 + 0.02 ), pot );
    }
    return seen;
  }
`
