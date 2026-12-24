// The room as a blueprint: the same things as white lines on blue. No textures, no lights, no shadows, so it runs on almost anything.
// Every surface writes which way it faces and how far away it is; one pass over that finds the edges and draws them.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

let kept = ''; // films are always in full colour, also when the room is a blueprint
export function inColour(draw) { const S = THREE.ShaderLib.physical, was = S.fragmentShader; if (kept) S.fragmentShader = kept; try { return draw(); } finally { S.fragmentShader = was; } }
export function useLines() {
  const S = THREE.ShaderLib.physical; kept = S.fragmentShader; S.fragmentShader = `
uniform vec3 diffuse; uniform float opacity; varying vec3 vViewPosition;
#include <common>
#include <uv_pars_fragment>
#include <map_pars_fragment>
#include <alphatest_pars_fragment>
#include <normal_pars_fragment>
float grid(vec2 p) { vec2 q = p / 0.25, w = fwidth(q), g = abs(fract(q - 0.5) - 0.5) / max(w, vec2(1e-4)); return (1.0 - min(min(g.x, g.y), 1.0)) * clamp(0.35 / max(w.x, w.y), 0.0, 1.0); }
void main() {
  vec4 diffuseColor = vec4(diffuse, opacity);
  #include <map_fragment>
  #include <alphatest_fragment>
  #ifdef USE_MAP
    if (diffuseColor.a < 0.45) discard;
  #endif
  vec3 n = normalize(vNormal) * (gl_FrontFacing ? 1.0 : -1.0); float tone = -1.0; mat4 inv = inverse(viewMatrix); vec3 wp = (inv * vec4(-vViewPosition, 1.0)).xyz, wn = (inv * vec4(n, 0.0)).xyz;
  #ifdef USE_MAP
    float l = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
    #if defined(MURAL)
      tone = diffuseColor.r - diffuseColor.g > 0.2 ? 0.86 : 0.0;
    #elif defined(PHOTO)
      tone = 1.0 - l * 0.75;
    #else
      tone = smoothstep(0.02, 0.8, l);
    #endif
  #else
    if (wn.y > 0.9 && wp.y < 0.01) tone = -1.0 - grid(wp.xz) * 0.5; else if (wn.z > 0.9 && wp.z < -2.98) tone = -1.0 - grid(wp.xy) * 0.3;
  #endif
  gl_FragColor = vec4(n.xy, tone, vViewPosition.z);
}`;
}
class LinePass extends Pass {
  constructor() {
    super(); this.m = new THREE.ShaderMaterial({ uniforms: { t: { value: null }, px: { value: new THREE.Vector2() }, night: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: `
uniform sampler2D t; uniform vec2 px; uniform float night; varying vec2 v;
void main() {
  vec4 c = texture2D(t, v); float e = 0.0; vec4 a, b;
  for (int i = 0; i < 2; i++) { vec2 o = i == 0 ? vec2(px.x, 0.0) : vec2(0.0, px.y); a = texture2D(t, v - o); b = texture2D(t, v + o); e = max(e, smoothstep(0.16, 0.5, max(length(a.xy - c.xy), length(b.xy - c.xy)))); e = max(e, smoothstep(0.006, 0.022, abs(a.w + b.w - 2.0 * c.w) / max(0.4, c.w))); }
  float far = clamp((c.w - 1.0) / 6.0, 0.0, 1.0); vec3 deep = mix(vec3(0.058, 0.24, 0.56), vec3(0.07, 0.275, 0.63), far) * mix(1.0, 0.62, night), ink = vec3(0.87, 0.93, 1.0); vec3 col = deep;
  if (c.z >= 0.0) col = mix(vec3(0.84, 0.91, 1.0), deep * 0.86, c.z); else col = mix(deep, vec3(0.35, 0.53, 0.88), clamp(-1.0 - c.z, 0.0, 1.0));
  if (c.w > 50.0) col = deep; gl_FragColor = vec4(mix(col, ink, e * mix(1.0, 0.72, far)), 1.0);
}` }); this.q = new FullScreenQuad(this.m); this.needsSwap = true;
  }
  render(r, write, read) { this.m.uniforms.t.value = read.texture; this.m.uniforms.px.value.set(1 / read.width, 1 / read.height).multiplyScalar(Math.max(1, r.getPixelRatio() * 0.75)); r.setRenderTarget(this.renderToScreen ? null : write); this.q.render(r); }
}
export function linesPass(renderer) { renderer.setClearColor(new THREE.Color(0, 0, -1), 60); return new LinePass(); }
