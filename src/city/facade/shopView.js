import { kindTable } from './shopKinds.js'

// What one sees through the glass of a shop, a café or an office. The view ray meets flat pictures at several depths:
// decoration at the glass, a display on a board, the furniture and the far wall. tools/shopWindows renders the pictures.
export const SHOP_VIEW = /* glsl */ `
  uniform sampler2D shopFronts, shopRooms;
  ${kindTable()}

  /** Reads cell ( column, row, height in cells ) of a sheet. \`foot\` is the size of a screen pixel as a share of the width of the cell. */
  vec4 cellOf( sampler2D sheet, vec3 cell, vec2 uv, float pixels, float foot ) {
    // The pictures are neighbours, so the smallest copies are not used and the edge keeps a distance.
    float level = clamp( log2( max( foot * pixels, 1e-6 ) ), 0.0, 4.0 );
    vec2 edge = exp2( level ) * vec2( 0.6, 1.2 / cell.z ) / pixels;
    uv = clamp( uv, edge, 1.0 - edge );
    return textureLod( sheet, vec2( ( cell.x + uv.x ) / 4.0, 1.0 - ( cell.y + cell.z * ( 1.0 - uv.y ) ) / 7.0 ), level );
  }

  /** \`at\` is the place on the glass from its middle, \`d\` the direction of the view ( right, up, in ) and \`far\` the distance of the glass, in metres. */
  vec3 shopView( vec2 at, vec3 d, float far, float foot, vec2 size, float seed, float on, vec3 street ) {
    bool door = seed >= 32.0;
    if ( door ) seed -= 32.0;
    int kind = clamp( int( seed ) - 1, 0, KINDS - 1 );
    bool office = kind == 0;
    bool empty = ROOMS[ kind ].z < 0.0;
    float r = fract( seed );
    vec4 pick = fract( r * vec4( 7.7, 31.0, 131.0, 47.0 ) );
    float low = - size.y * 0.5, high = size.y * 0.5;
    float ground = low - ( door || size.y > 2.4 ? 0.0 : office ? 0.85 : 0.45 );
    float top = max( ground + 3.0, high + 0.15 );
    float wide = max( 2.8, size.x * 0.5 + 1.4 );
    vec3 p = vec3( at.x + ( pick.x - 0.5 ) * 1.6, at.y, 0.0 );
    vec3 light = LIGHTS[ kind ] * on;

    float deep = 4.2 + 1.3 * pick.y;
    float tx = ( ( d.x < 0.0 ? - wide : wide ) - p.x ) / ( abs( d.x ) < 1e-4 ? 1e-4 : d.x );
    float ty = ( ( d.y < 0.0 ? ground : top ) - p.y ) / ( abs( d.y ) < 1e-4 ? ( d.y < 0.0 ? - 1e-4 : 1e-4 ) : d.y );
    float tz = deep / d.z;
    float t = min( tx, min( ty, tz ) );
    vec3 h = p + d * t;
    // How much wider a pixel is on a thing \`z\` metres behind the glass.
    float grow = foot * ( far + t * d.z ) / far;
    vec3 seen;
    if ( t == ty ) {
      if ( d.y < 0.0 ) {
        float plank = floor( h.x / 0.16 );
        float joint = office || kind > 12 ? 1.0 : 1.0 - 0.35 * step( 0.94, fract( h.x / 0.16 ) ) * step( grow, 0.02 );
        seen = FLOORS[ kind ] * ( office ? 0.85 : 0.75 + 0.35 * hash21( vec2( plank, floor( h.z / 1.7 + plank * 0.37 ) ) ) ) * joint * 0.8;
      } else {
        vec2 c = office ? abs( fract( vec2( h.x / 1.9, h.z / 1.6 ) ) - 0.5 ) * vec2( 1.9, 1.6 ) - vec2( 0.6, 0.12 ) : vec2( length( ( fract( h.xz / 1.3 ) - 0.5 ) * 1.3 ) - 0.06 );
        seen = vec3( 0.42 ) + 3.0 * ( 1.0 - smoothstep( 0.0, 0.012 + grow, max( c.x, c.y ) ) );
      }
    } else if ( empty ) seen = vec3( 0.42, 0.4, 0.36 );
    else {
      vec2 w = vec2( t == tz ? h.x + wide : h.z + 1.3, h.y - ground );
      seen = cellOf( shopRooms, vec3( ROOMS[ kind ].zw + ( office && pick.w > 0.5 ? vec2( 1.0, 0.0 ) : vec2( 0.0 ) ), 1.0 ), vec2( fract( w.x / 5.6 + pick.w ), w.y / ( top - ground ) ), 768.0, grow / 5.6 ).rgb;
      seen *= t == tz ? 1.0 : 0.7;
    }
    seen *= 1.0 - 0.05 * h.z;

    // Furniture and guests in the middle of the room.
    vec3 q = p + d * ( 2.3 / d.z );
    if ( ROOMS[ kind ].x >= 0.0 && abs( q.x ) < wide ) {
      vec4 item = cellOf( shopRooms, vec3( ROOMS[ kind ].xy, 1.0 ), vec2( fract( q.x / 4.8 + pick.y ), ( q.y - ground + 0.12 ) / 2.4 ), 768.0, foot * ( far + 2.3 ) / far / 4.8 );
      seen = mix( seen, item.rgb, item.a * step( q.y, ground + 2.27 ) );
    }
    seen *= light;

    bool goods = ! door && ! empty && ( office ? pick.z < 0.45 && size.y < 2.4 : kind < 2 || kind > 7 || pick.z > 0.2 );
    vec3 spot = light * ( 0.85 + 0.35 * vnoise( vec2( at.x * 1.7, r * 77.0 ) ) ) + street * 0.12;
    if ( goods ) {
      float shelf = office ? 0.3 : 0.8, stands = office ? 0.14 : 0.42;
      float tb = ( low + 0.02 - at.y ) / min( d.y, - 1e-4 );
      float zb = tb * d.z;
      if ( d.y < 0.0 && zb < shelf ) seen = BOARDS[ kind ] * spot * ( 0.45 + 0.4 * zb / shelf );
      q = vec3( at, 0.0 ) + d * ( stands / d.z );
      bool tall = FRONTS[ kind * 3 ].z > 1.5;
      vec2 tile = tall ? vec2( 2.0 ) : vec2( 2.4, 1.2 );
      float x = q.x / tile.x + r * 13.0;
      vec3 cell = FRONTS[ kind * 3 + int( 2.99 * hash21( vec2( floor( x ), r * 91.0 ) ) ) ];
      // Shop dummies stand lower behind a small window, so that one sees their heads.
      float base = low + 0.02 - ( tall ? clamp( 2.0 - size.y, 0.0, 0.4 ) : 0.0 );
      vec2 uv = vec2( fract( x ), ( q.y - base + ( tall ? 0.1 : 0.12 ) ) / tile.y );
      vec4 item = cellOf( shopFronts, cell, uv, 1024.0, foot * ( far + stands ) / far / tile.x );
      item.a *= step( uv.y, 1.0 );
      seen = mix( seen, item.rgb * spot * 1.1, item.a );
    }
    float deco = fract( r * 211.0 );
    if ( ! door && ! empty && deco < ( office ? 0.15 : 0.62 ) ) {
      q = vec3( at, 0.0 ) + d * ( 0.12 / d.z );
      vec2 uv = vec2( fract( q.x / 2.4 + pick.x ), 1.0 - ( high - q.y ) / 1.2 );
      vec4 item = cellOf( shopFronts, vec3( deco < 0.4 && ! office ? 0.0 : 1.0, 6.0, 1.0 ), uv, 1024.0, foot * ( far + 0.12 ) / far / 2.4 );
      seen = mix( seen, item.rgb * ( spot + 0.25 ), item.a * step( 0.0, uv.y ) * step( uv.y, 1.0 ) );
    }
    if ( office && pick.w < 0.55 ) {
      // A blind that somebody has pulled down by some way. The slats are open.
      float hem = high - size.y * ( 0.15 + 1.1 * pick.w );
      float slat = fract( at.y / 0.045 ), lines = smoothstep( 0.02, 0.008, foot );
      float cover = step( hem, at.y ) * mix( 0.7, step( 0.3 + 0.5 * clamp( d.y * 1.5 + 0.2, 0.0, 0.7 ), slat ), lines );
      seen = mix( seen, vec3( 0.62, 0.62, 0.58 ) * ( light * 0.45 + street * 0.16 ) * ( 0.75 + 0.25 * slat ), cover );
    }
    return seen;
  }
`
