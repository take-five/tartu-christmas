// Skin is a little oily, eyes are wet and hair shines. Before this all of them were as rough as wool, and faces looked like clay.

/** How rough hair is, and the knitted hat or the scarf that is painted on some heads in its place. */
export const [HAIR, WOOL] = [0.5, 0.9]

/** `hairiness` is the share of hair at a point, painted on the head or as strands. */
export const SKIN_PARS = 'uniform vec3 mouthAt;\nuniform float hairRough;\nfloat hairiness = 0.0;\nfloat bare = 0.0;\nfloat strand = 0.0;\nfloat hairLight = 0.0;'

/** Runs before the light. */
export const SKIN_SURFACE = /* glsl */ `
  if ( isEye ) {
    normal = normalize( vNormal );
    roughnessFactor = 0.2;
  } else if ( vPart < 0.5 ) {
    // The clothes and the hair of people indoors are in the same picture as their skin, below the neck and above the forehead.
    float up = ( vRest.y - mouthAt.x ) / mouthAt.z;
    bare = isInside ? 0.0 : smoothstep( -0.09, -0.06, up ) * smoothstep( 0.13, 0.1, up );
    // Long hair at the back has the height of a face, and not all of it is marked as hair.
    bare *= smoothstep( -0.16, -0.12, ( vRest.z - mouthAt.y ) / mouthAt.z );
    roughnessFactor = mix( 0.9, 0.5, bare );
    // Little light comes into a mouth.
    if ( isInside ) {
      occlusion *= 0.3;
      diffuseColor.rgb *= 0.45;
    }
  }
  if ( hairiness > 0.0 && hairRough < 0.8 ) {
    // A strand that is lighter than the hair around it lies higher and catches the lamps. Without this the shine is one large spot, as on plastic.
    float around = textureLod( map, at, 4.0 ).g;
    // In black hair the differences are mostly noise of the picture.
    strand = clamp( ( hairLight - around ) / ( around + 0.03 ), -0.6, 0.8 );
    roughnessFactor = mix( roughnessFactor, mix( 0.9, hairRough, smoothstep( -0.1, 0.5, strand ) ), hairiness );
    normal = normalize( normal + viewMatrix[ 1 ].xyz * strand * 0.5 * hairiness );
  }
`

/** Each eye shows a lamp above the viewer as a small spot. Rooms have no lamps for the shader, so skin gets its shine here. */
export const SKIN_SHINE = /* glsl */ `
  bool isRoom = styled( 65536.0 ) || styled( 64.0 );
  if ( isEye || ( isRoom && bare + hairiness > 0.0 ) ) {
    vec3 toEye = normalize( vViewPosition );
    vec3 above = normalize( viewMatrix[ 1 ].xyz + toEye * 0.9 );
    if ( isEye ) totalEmissiveRadiance += vec3( 1.0, 0.9, 0.76 ) * smoothstep( 0.965, 0.985, dot( reflect( - toEye, normal ), above ) ) * ( isRoom ? 0.7 : 0.3 );
    else totalEmissiveRadiance += vec3( 1.0, 0.8, 0.58 ) * pow( saturate( dot( normal, normalize( above + toEye ) ) ), mix( 14.0, 10.0, hairiness ) ) * mix( bare * 0.05, max( 0.0, strand ) * 0.06, hairiness );
  }
`
