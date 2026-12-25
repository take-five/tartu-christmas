import { ROWS, kindTable, roomCell } from './shopKinds.js'

const corner = (name) => `vec2( ${roomCell(name).map((v) => v.toFixed(1)).join(', ')} )`

// What one sees through the glass of a shop, a café or an office. The view ray meets flat pictures at several depths:
// decoration at the glass, a display on a board, the furniture and the far wall. tools/shopWindows renders the pictures.
export const SHOP_VIEW = /* glsl */ `
  uniform sampler2D shopFronts, shopRooms;
  ${kindTable()}

  /** The pictures of tables, and those of the guests who sit behind them. */
  const vec2 SEATS_AT = ${corner('seats')}, BEHIND_AT = ${corner('seats-behind')};
  const float FRONT_ROWS = ${ROWS.fronts.toFixed(1)}, ROOM_ROWS = ${ROWS.rooms.toFixed(1)};

  /** Reads the box ( column, row, width, height ) of a sheet, in cells of \`pixels\` texels. The sheet has \`rows\` rows. \`foot\` is the size of a screen pixel in widths of a cell. */
  vec4 cellOf( sampler2D sheet, float rows, vec4 cell, vec2 uv, float pixels, float foot ) {
    // The pictures are neighbours, so the smallest copies are not used and the edge keeps a distance.
    float level = clamp( log2( max( foot * pixels, 1e-6 ) ), 0.0, 4.0 );
    vec2 edge = exp2( level ) * vec2( 0.6, 1.2 ) / cell.zw / pixels;
    uv = clamp( uv, edge, 1.0 - edge );
    return textureLod( sheet, vec2( ( cell.x + cell.z * uv.x ) / 4.0, 1.0 - ( cell.y + cell.w * ( 1.0 - uv.y ) ) / rows ), level );
  }

  /**
   * The place along a row of things that stand \`pitch\` metres apart and are \`wide\` metres wide: ( number, 0 to 1 across it, its middle ).
   * The gaps differ, and some things are turned around.
   */
  vec3 placeIn( float x, float pitch, float wide, float seed ) {
    float n = floor( x / pitch ), dice = hash21( vec2( n, seed * 57.0 ) );
    float from = n * pitch + ( pitch - wide ) * dice, u = ( x - from ) / wide;
    return vec3( n, fract( dice * 37.0 ) < 0.5 ? u : 1.0 - u, from + wide * 0.5 );
  }
  /** Which of \`count\` pictures place \`n\` shows. Neighbours differ, and each room has another order. */
  float pictureOf( float n, float count, float seed ) {
    return mod( n * ( fract( seed * 29.0 ) < 0.5 ? 1.0 : count - 1.0 ) + floor( fract( seed * 83.0 ) * count ), count );
  }
  /** Another dye for clothes. Grey parts such as the faces of shop dummies keep their colour. */
  vec3 dyed( vec3 c, float turn ) {
    float grey = dot( c, vec3( 0.333 ) ), top = max( c.r, max( c.g, c.b ) );
    vec3 k = c - grey, axis = vec3( 0.577 );
    vec3 other = grey + 0.55 * ( k * cos( turn ) + cross( axis, k ) * sin( turn ) );
    return mix( c, max( other, 0.0 ), smoothstep( 0.2, 0.4, ( top - min( c.r, min( c.g, c.b ) ) ) / max( top, 1e-3 ) ) );
  }
  /** White things under a lamp would glow like the lamp. */
  vec3 calm( vec3 c ) { return c / ( 1.0 + 0.35 * dot( c, c ) ); }

  /**
   * A table or a bench at the place \`q\` of the room, from the pictures at \`sheet\`. They have four rows of three, each 1.6 m wide and high.
   * A flat picture gets narrow when one looks at it from the side, and people do not. \`bent\` below 1 makes it wider.
   */
  vec4 seatAt( vec2 sheet, vec3 q, float shift, vec2 seats, float r, float wide, float ground, float bent, float foot ) {
    vec3 place = placeIn( q.x + shift, 2.05, 1.6 / bent, r );
    // There is one picture of people on a bench, so most places of a hall stay free.
    float taken = step( seats.y > 1.5 ? 0.0 : 0.5, hash21( vec2( place.x, r * 11.0 ) ) );
    // The side walls do not cut through people.
    taken *= step( abs( place.z - shift ), wide - 0.5 );
    float k = seats.x + pictureOf( place.x, seats.y, r ), v = ( q.y - ground + 0.05 ) / 1.6;
    vec4 item = cellOf( shopRooms, ROOM_ROWS, vec4( sheet + vec2( mod( k, 3.0 ), 2.0 * floor( k / 3.0 ) ) / 3.0, 1.0 / 3.0, 2.0 / 3.0 ), vec2( place.y, v ), 576.0, foot / 4.8 );
    item.a *= step( abs( place.y - 0.5 ), 0.5 ) * step( abs( v - 0.5 ), 0.5 ) * taken;
    return item;
  }

  #ifdef GUESTS_ROOM
    /** How far along the view the thing is that shopView shows, from the glass, in metres. Real tables and people stand before it or behind it. */
    float seenAt = 0.0;
  #endif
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
    vec2 sides = vec2( - wide, wide );
    #ifdef GUESTS_ROOM
      // One room is behind all windows of the place, and its size is that of the house.
      p.x = at.x + vInner.y;
      sides = vBox.xy + vInner.y;
      ground = vBox.z;
      top = vBox.w;
      deep = vInner.x;
    #endif
    float tx = ( ( d.x < 0.0 ? sides.x : sides.y ) - p.x ) / ( abs( d.x ) < 1e-4 ? ( d.x < 0.0 ? - 1e-4 : 1e-4 ) : d.x );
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
      vec2 w = vec2( t == tz ? h.x - sides.x : h.z + 1.3, h.y - ground );
      seen = cellOf( shopRooms, ROOM_ROWS, vec4( ROOMS[ kind ].zw + ( office && pick.w > 0.5 ? vec2( 1.0, 0.0 ) : vec2( 0.0 ) ), 1.0, 1.0 ), vec2( fract( w.x / 5.6 + pick.w ), w.y / ( top - ground ) ), 576.0, grow / 5.6 ).rgb;
      seen *= t == tz ? 1.0 : 0.7;
    }
    seen *= 1.0 - 0.05 * h.z;
    #ifdef GUESTS_ROOM
      seenAt = t;
      if ( at.y < ground ) {
        // The step up to the floor, behind the lowest part of the glass.
        seen = FLOORS[ kind ] * 0.35;
        seenAt = 0.0;
      }
    #endif

    // Furniture and guests in the middle of the room.
    vec3 q = p + d * ( 2.3 / d.z );
    if ( ROOMS[ kind ].x >= 0.0 && q.x > sides.x && q.x < sides.y ) {
      vec4 item = cellOf( shopRooms, ROOM_ROWS, vec4( ROOMS[ kind ].xy, 1.0, 1.0 ), vec2( fract( q.x / 4.8 + pick.y ), ( q.y - ground + 0.12 ) / 2.4 ), 576.0, foot * ( far + 2.3 ) / far / 4.8 );
      item.a *= step( q.y, ground + 2.27 );
      seen = mix( seen, calm( item.rgb ), item.a );
      #ifdef GUESTS_ROOM
        if ( item.a > 0.5 ) seenAt = min( seenAt, 2.3 / d.z );
      #endif
    }
    vec2 seats = SEATS[ kind ];
    #ifdef GUESTS_ROOM
      // The guests are real.
      seats.y = 0.0;
    #endif
    if ( seats.y > 0.0 ) {
      // The guests behind a table are farther away than the table, so they move against it when the player walks.
      float bent = clamp( d.z / length( d.xz ), 0.86, 1.0 );
      vec4 behind = seatAt( BEHIND_AT, p + d * ( 2.75 / d.z ), pick.y * 40.0, seats, r, wide, ground, bent, foot * ( far + 2.75 ) / far );
      seen = mix( seen, calm( behind.rgb ), behind.a );
      vec4 item = seatAt( SEATS_AT, q, pick.y * 40.0, seats, r, wide, ground, bent, foot * ( far + 2.3 ) / far );
      seen = mix( seen, calm( item.rgb ), item.a );
    }
    seen *= light;

    bool goods = ! door && FRONTS[ kind * 3 ].z > 0.0 && ( office ? pick.z < 0.45 && size.y < 2.4 : kind < 2 || kind > 7 || pick.z > 0.2 );
    vec3 spot = light * ( 0.85 + 0.35 * vnoise( vec2( at.x * 1.7, r * 77.0 ) ) ) + street * 0.12;
    if ( goods ) {
      float shelf = office ? 0.3 : 0.8, stands = office ? 0.14 : 0.42;
      float tb = ( low + 0.02 - at.y ) / min( d.y, - 1e-4 );
      float zb = tb * d.z;
      if ( d.y < 0.0 && zb < shelf ) {
        seen = BOARDS[ kind ] * spot * ( 0.45 + 0.4 * zb / shelf );
        #ifdef GUESTS_ROOM
          seenAt = tb;
        #endif
      }
      q = vec3( at, 0.0 ) + d * ( stands / d.z );
      bool tall = FRONTS[ kind * 3 ].z > 1.5;
      vec2 tile = tall ? vec2( 2.0 ) : vec2( 2.4, 1.2 );
      float x = q.x / tile.x + r * 13.0, across = fract( x ), dye = 0.0;
      vec4 cell;
      vec3 place;
      if ( tall ) {
        // The two pictures of clothes have three places each, and every place is chosen alone.
        place = placeIn( q.x + r * 26.0, 0.76, 0.667, r );
        float k = pictureOf( place.x, 6.0, r );
        cell = vec4( FRONTS[ kind * 3 ].xy + vec2( k / 3.0, 0.0 ), 1.0 / 3.0, 2.0 );
        across = place.y;
        // Place 4 is the spruce on a stand.
        if ( k != 4.0 ) dye = 6.283 * hash21( vec2( place.x, r * 23.0 ) );
      } else {
        vec3 display = FRONTS[ kind * 3 + int( 2.99 * hash21( vec2( floor( x ), r * 91.0 ) ) ) ];
        cell = vec4( display.xy, 1.0, display.z );
      }
      // Shop dummies stand lower behind a small window, so that one sees their heads.
      float base = low + 0.02 - ( tall ? clamp( 2.0 - size.y, 0.0, 0.4 ) : 0.0 );
      vec2 uv = vec2( across, ( q.y - base + ( tall ? 0.1 : 0.12 ) ) / tile.y );
      vec4 item = cellOf( shopFronts, FRONT_ROWS, cell, uv, 1024.0, foot * ( far + stands ) / far / tile.x );
      item.a *= step( uv.y, 1.0 ) * step( abs( across - 0.5 ), 0.5 );
      if ( dye > 0.0 ) item.rgb = dyed( item.rgb, dye );
      seen = mix( seen, calm( item.rgb * spot * 1.1 ), item.a );
      #ifdef GUESTS_ROOM
        if ( item.a > 0.5 ) seenAt = min( seenAt, stands / d.z );
      #endif
    }
    float deco = fract( r * 211.0 );
    if ( ! door && ! empty && deco < ( office ? 0.15 : 0.62 ) ) {
      q = vec3( at, 0.0 ) + d * ( 0.12 / d.z );
      vec2 uv = vec2( fract( q.x / 2.4 + pick.x ), 1.0 - ( high - q.y ) / 1.2 );
      vec4 item = cellOf( shopFronts, FRONT_ROWS, vec4( deco < 0.4 && ! office ? 0.0 : 1.0, 6.0, 1.0, 1.0 ), uv, 1024.0, foot * ( far + 0.12 ) / far / 2.4 );
      seen = mix( seen, item.rgb * ( spot + 0.25 ), item.a * step( 0.0, uv.y ) * step( uv.y, 1.0 ) );
      #ifdef GUESTS_ROOM
        if ( item.a > 0.5 && uv.y > 0.0 && uv.y < 1.0 ) seenAt = min( seenAt, 0.12 / d.z );
      #endif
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
