// render.js - the WebGL renderer with the flat cartoon post look:
//   MSAA scene render -> one post pass: soft ink outline on silhouettes (from depth), depth of field (real focus distance),
//   colour grade (lift / tint / saturation), vignette, light film grain -> canvas. Then 2D overlays (captions, cards) on top.
import * as THREE from "three";
import { clamp } from "./util.js";

export const CFG = Object.assign({ W: 1920, H: 1080, fps: 30, ss: 2 }, window.CONFIG || {});
// supersampling: the scene and the post pass run at ss x the output size, then the image is filtered down to W x H.
// Thin edges (door frames, window bars, outlines, hair) then stay put from frame to frame instead of crawling (flicker).
const SS = Math.max(1, Math.round(new URLSearchParams(location.search).get("ss") || CFG.ss)); const RW = CFG.W * SS, RH = CFG.H * SS;
export let R = null; // { renderer, rt, post, quad, scene2, cam2, out2d }

const POST_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const POST_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tColor; uniform sampler2D tDepth;
uniform vec2 res; uniform float near; uniform float far;
uniform float focus; uniform float blurFar; uniform float blurNear; uniform float dofOn;
uniform float inkOn; uniform float inkW; uniform float inkDark;
uniform vec3 lift; uniform vec3 gain; uniform float sat; uniform float vig; uniform float grain; uniform float seed; uniform float bright;
float lin(float d){ return (near * far) / (far - d * (far - near)); }
float Z(vec2 uv){ return lin(texture2D(tDepth, uv).x); }
float coc(float z){
  if (dofOn < 0.5) return 0.0;
  float d = (z - focus) / max(z, 1.0);            // relative distance from the focal plane
  return d > 0.0 ? clamp(d * 2.2, 0.0, 1.0) * blurFar : clamp(-d * 1.6, 0.0, 1.0) * blurNear;
}
float rnd(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)) + seed) * 43758.5453); }
void main(){
  vec2 px = 1.0 / res;
  float z = Z(vUv);
  vec3 col = texture2D(tColor, vUv).rgb;
  // depth of field: gather in a golden-angle disc; a sample only spreads onto us as far as its own blur reaches
  float c0 = coc(z);
  if (dofOn > 0.5) {
    vec3 acc = col; float wsum = 1.0; float maxR = max(blurFar, blurNear);
    for (int i = 1; i < 32; i++) {
      float fi = float(i); float r = sqrt(fi / 31.0) * maxR; float a = fi * 2.39996;
      vec2 o = vec2(cos(a), sin(a)) * r * px;
      float zs = Z(vUv + o); float cs = coc(zs);
      float reach = (zs < z - 2.0) ? cs : min(cs, c0);   // nearer blurred things bleed over us, farther ones only within our blur
      float w = smoothstep(r - 1.5, r + 0.5, reach);
      acc += texture2D(tColor, vUv + o).rgb * w; wsum += w;
    }
    col = acc / wsum;
  }
  // ink outline: this pixel is on the near side of a depth step (a silhouette) -> darken it a little (cartoon ink, not black)
  if (inkOn > 0.5) {
    float e = 0.0; vec2 s = px * inkW;
    for (int k = 0; k < 4; k++) {
      vec2 d = k == 0 ? vec2(s.x, 0.0) : k == 1 ? vec2(-s.x, 0.0) : k == 2 ? vec2(0.0, s.y) : vec2(0.0, -s.y);
      float zn = Z(vUv + d); e = max(e, (zn - z) / z);
    }
    float ink = smoothstep(0.035, 0.11, e) * (1.0 - clamp(c0 / 4.0, 0.0, 1.0));
    col = mix(col, col * inkDark, ink);
  }
  // grade
  col = col * gain + lift;
  float l = dot(col, vec3(0.299, 0.587, 0.114)); col = mix(vec3(l), col, sat);
  col *= bright;
  vec2 q = vUv - 0.5; col *= 1.0 - vig * smoothstep(0.35, 0.95, length(q * vec2(1.0, res.y / res.x) * 1.6));
  col += (rnd(vUv * res) - 0.5) * grain;
  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  #include <colorspace_fragment>
}`;

export function initRenderer() {
  if (R) return R;
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(1); renderer.setSize(RW, RH, false);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.domElement.id = "gl"; renderer.domElement.style.display = "none"; document.body.appendChild(renderer.domElement);
  const depthTexture = new THREE.DepthTexture(RW, RH); depthTexture.type = THREE.FloatType;
  const rt = new THREE.WebGLRenderTarget(RW, RH, { samples: 4, depthTexture, type: THREE.HalfFloatType });
  rt.texture.colorSpace = THREE.LinearSRGBColorSpace;
  const post = new THREE.ShaderMaterial({ vertexShader: POST_VS, fragmentShader: POST_FS, depthTest: false, depthWrite: false,
    uniforms: { tColor: { value: rt.texture }, tDepth: { value: depthTexture }, res: { value: new THREE.Vector2(RW, RH) }, near: { value: 5 }, far: { value: 2e5 },
      focus: { value: 300 }, blurFar: { value: 0 }, blurNear: { value: 0 }, dofOn: { value: 0 }, inkOn: { value: 1 }, inkW: { value: 1.6 * SS }, inkDark: { value: 0.42 },
      lift: { value: new THREE.Vector3(0, 0, 0) }, gain: { value: new THREE.Vector3(1, 1, 1) }, sat: { value: 1.05 }, vig: { value: 0.22 }, grain: { value: 0.018 }, seed: { value: 0 }, bright: { value: 1 } } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post); quad.frustumCulled = false;
  const scene2 = new THREE.Scene(); scene2.add(quad); const cam2 = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  // the visible output: a 2D canvas (GL image + overlays: captions, quiz cards, titles)
  let out = document.getElementById("c"); if (!out) { out = document.createElement("canvas"); out.id = "c"; document.body.appendChild(out); }
  out.width = CFG.W; out.height = CFG.H; const out2d = out.getContext("2d");
  R = { renderer, rt, post, quad, scene2, cam2, out, out2d };
  return R;
}
// render one frame of a scene through a camera with post settings { dof: { focus (cm), far (px), near (px) } | null, ink, grade }
export function draw(scene, camera, o = {}) {
  const { renderer, rt, post, scene2, cam2, out2d } = initRenderer();
  const u = post.uniforms;
  u.near.value = camera.near; u.far.value = camera.far;
  const dof = o.dof; u.dofOn.value = dof ? 1 : 0; if (dof) { u.focus.value = dof.focus; u.blurFar.value = (dof.far ?? 6) * SS; u.blurNear.value = (dof.near ?? dof.far ?? 6) * SS; }
  u.inkOn.value = o.ink === false ? 0 : 1; u.inkDark.value = o.inkDark ?? 0.42;
  const g = o.grade || {}; u.lift.value.set(...(g.lift || [0, 0, 0])); u.gain.value.set(...(g.gain || [1, 1, 1])); u.sat.value = g.sat ?? 1.05; u.vig.value = g.vig ?? 0.22; u.grain.value = g.grain ?? 0; u.bright.value = g.bright ?? 1;
  u.seed.value = 0.5; // a fixed grain pattern: grain that changes every frame reads as flicker in a video
  renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.render(scene2, cam2);
  out2d.globalAlpha = 1; out2d.imageSmoothingEnabled = true; out2d.imageSmoothingQuality = "high"; out2d.drawImage(renderer.domElement, 0, 0, CFG.W, CFG.H);
  return out2d;
}
export const jpeg = (q = 0.92) => R.out.toDataURL("image/jpeg", q);
// blend the current output with a previous frame image (dissolves between shots)
export function blendOver(img, a) { const x = R.out2d; x.globalAlpha = clamp(a); x.drawImage(img, 0, 0, CFG.W, CFG.H); x.globalAlpha = 1; }
