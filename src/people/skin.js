// Skin is a little oily, eyes are wet and hair shines. Before this all of them were as rough as wool, and faces looked like clay.

/** Between painted hair and skin the pictures have a white line, so no hair is brighter than this. */
export const BRIGHTEST = '0.7'

/** `hairiness` is the share of hair at a point, painted on the head or as strands. */
export const SKIN_PARS = 'uniform vec3 mouthAt;\nfloat hairiness = 0.0;\nfloat bare = 0.0;'

/** Runs before the light. */
export const SKIN_SURFACE = /* glsl */ `
  if ( isEye ) {
    normal = normalize( vNormal );
    roughnessFactor = 0.2;
  } else if ( vPart < 0.5 ) {
    // The clothes and the hair of people indoors are in the same picture as their skin, below the neck and above the forehead.
    float up = ( vRest.y - mouthAt.x ) / mouthAt.z;
    bare = isInside ? 0.0 : smoothstep( -0.09, -0.06, up ) * smoothstep( 0.13, 0.1, up );
    roughnessFactor = mix( 0.9, mix( 0.5, 0.62, hairiness ), bare );
    // Little light comes into a mouth.
    if ( isInside ) {
      occlusion *= 0.3;
      diffuseColor.rgb *= 0.45;
    }
  }
`

/** Each eye shows a lamp above the viewer as a small spot. Rooms have no lamps for the shader, so skin gets its shine here. */
export const SKIN_SHINE = /* glsl */ `
  bool isRoom = styled( 65536.0 ) || styled( 64.0 );
  if ( isEye || ( isRoom && bare > 0.0 ) ) {
    vec3 toEye = normalize( vViewPosition );
    vec3 above = normalize( viewMatrix[ 1 ].xyz + toEye * 0.9 );
    if ( isEye ) totalEmissiveRadiance += vec3( 1.0, 0.9, 0.76 ) * smoothstep( 0.965, 0.985, dot( reflect( - toEye, normal ), above ) ) * ( isRoom ? 0.7 : 0.3 );
    else totalEmissiveRadiance += vec3( 1.0, 0.8, 0.58 ) * pow( saturate( dot( normal, normalize( above + toEye ) ) ), mix( 14.0, 40.0, hairiness ) ) * bare * mix( 0.05, 0.025, hairiness );
  }
`
