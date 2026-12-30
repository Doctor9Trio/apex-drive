// Vehicles for traffic and parking, made from the downloaded models listed in CREDITS.txt (assets/life/traffic.js).
// realCar(T, id, level): level 0 near, 1 far, 2 a few dots high. realPaint(T): the one material for all of them.
(function (root) {
  const bytes = s => { const a = atob(s), u = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) u[i] = a.charCodeAt(i); return u.buffer; };
  root.realCar = (T, id, level = 0) => {
    const m = root.REAL.models[id], [n, , P, N, U, X, I] = m.lods[level], g = new T.BufferGeometry(), x = new Uint8Array(bytes(X)), paint = new Float32Array(n), hub = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { paint[i] = x[i * 2]; const h = m.hubs[x[i * 2 + 1] - 1]; if (h) { hub[i * 4] = h[0]; hub[i * 4 + 1] = h[1]; hub[i * 4 + 2] = h[2]; hub[i * 4 + 3] = h[0] > 0 && h[0] > m.steer ? 2 : 1; /* 2: steered as well */ } }
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(new Int16Array(bytes(P))).map(v => v / 4000), 3)); g.setAttribute("normal", new T.BufferAttribute(new Float32Array(new Int8Array(bytes(N))).map(v => v / 127), 3)); g.setAttribute("uv", new T.BufferAttribute(new Float32Array(new Uint16Array(bytes(U))).map(v => v / 65535), 2));
    g.setAttribute("paint", new T.BufferAttribute(paint, 1)); g.setAttribute("hub", new T.BufferAttribute(hub, 4)); g.setIndex(new T.BufferAttribute(new Uint16Array(bytes(I)), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return g; };
  if (root.REAL) for (const m of Object.values(root.REAL.models)) m.steer = Math.max(...m.hubs.map(h => h[0]), 0) - .6;

  // Paint: each vehicle has a colour of its own, laid only over bright grey parts of its painted panels, so glass, lamps and tyres keep theirs.
  // Wheels: `turn` holds how far they have rolled and how far the front ones are steered. Parked vehicles have no `turn` and stand still.
  root.realPaint = T => { const map = new T.Texture(); map.flipY = false; map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8; if (typeof Image !== "undefined") { const im = new Image(); im.onload = () => { map.image = im; map.needsUpdate = true; }; im.src = root.REAL.map; }
    const mat = new T.MeshStandardMaterial({ map, color: 0xe0e0e0 /* white paint is not whiter than white, also not in headlights */, roughness: .42, metalness: 0, envMapIntensity: 1, side: T.DoubleSide });
    mat.onBeforeCompile = s => {
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute float paint; attribute vec4 hub; attribute vec2 turn; varying float vPaint;\nvec3 rolled( vec3 p ) { float a = - turn.x, c = cos( a ), s = sin( a ); p.xy = vec2( c * p.x - s * p.y, s * p.x + c * p.y ); if ( hub.w > 1.5 ) { float d = cos( turn.y ), e = sin( turn.y ); p.xz = vec2( d * p.x - e * p.z, e * p.x + d * p.z ); } return p; }")
        .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\nif ( hub.w > .5 ) objectNormal = rolled( objectNormal );")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPaint = paint; if ( hub.w > .5 ) transformed = rolled( transformed - hub.xyz ) + hub.xyz;");
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vPaint;")
        .replace("#include <color_fragment>", "#include <color_fragment>\n#if defined( USE_COLOR ) || defined( USE_INSTANCING_COLOR )\n{ /* taken off again, then laid on where it belongs */ diffuseColor.rgb /= max( vColor.rgb, vec3( .01 ) ); float lo = min( diffuseColor.r, min( diffuseColor.g, diffuseColor.b ) ), hi = max( diffuseColor.r, max( diffuseColor.g, diffuseColor.b ) ); if ( vPaint > 1.5 ) { /* painted lorries: three colourings, picked by the colour of the vehicle */ if ( vColor.r < .5 ) diffuseColor.rgb = diffuseColor.bgr; else if ( vColor.g < .5 ) diffuseColor.g = mix( diffuseColor.g, diffuseColor.b, .75 * smoothstep( .1, .4, hi - lo ) ); } else diffuseColor.rgb *= mix( vec3( 1. ), vColor.rgb, vPaint * smoothstep( .1, .3, lo ) * ( 1. - smoothstep( .1, .25, hi - lo ) ) ); }\n#endif")
        .replace("#include <opaque_fragment>", "{ /* very bright light, such as headlights close behind, is softened: colours stay, white does not flare */ float m = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ); if ( m > 1. ) outgoingLight *= ( 1. + ( m - 1. ) / ( 1. + ( m - 1. ) * 1.2 ) ) / m; }\n#include <opaque_fragment>"); };
    return mat; };
})(typeof window !== "undefined" ? window : globalThis);
