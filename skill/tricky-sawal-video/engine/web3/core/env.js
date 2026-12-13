// env.js - sky, sun / moon, stars, distant ridges, fog (atmospheric perspective) and the light rig of a world.
// ENV presets: night, dawn, day, dusk, interiorNight, overcast. A world picks one and can override any field.
import * as THREE from "three";
import { G, mesh, sphere, put } from "./geo.js";
import { unlit, toon } from "./mat.js";
import { D2R, rng, mix, shade, fbm } from "./util.js";

export const ENV = {
  night: { zenith: "#0d1433", horizon: "#27356a", ground: "#2a2a35", fog: "#26305a", fogNear: 2500, fogFar: 26000, amb: "#6f7fb8", ambI: 1.0, hemiG: "#3a3428",
    key: { col: "#a9b8ff", i: 0.55, dir: [-0.35, -0.5, 0.78] }, stars: 1, moon: { dir: [0.4, 0.8, 0.45], r: 900, col: "#f4f1d8" }, ridges: ["#1c2448", "#141a36"], grade: { lift: [0.0, 0.004, 0.02], gain: [0.96, 0.98, 1.06], sat: 0.95 } },
  dawn: { zenith: "#b77a96", horizon: "#f0b48a", ground: "#7a6a58", fog: "#e2a98c", fogNear: 3000, fogFar: 45000, amb: "#d7b6b0", ambI: 1.0, hemiG: "#7a6250",
    key: { col: "#ffd6a8", i: 0.85, dir: [0.75, 0.55, 0.25] }, sun: { dir: [0.72, 0.65, 0.08], r: 1100, col: "#fff0c8" }, ridges: ["#7a7495", "#9a8aa6"], grade: { lift: [0.01, 0.0, 0.0], gain: [1.02, 0.99, 0.97], sat: 1.0 } },
  day: { zenith: "#5f9fe0", horizon: "#cfe4f2", ground: "#8a7a5a", fog: "#cfe0ec", fogNear: 4000, fogFar: 60000, amb: "#e8eef5", ambI: 1.0, hemiG: "#8a7a5a",
    key: { col: "#fff6e6", i: 0.95, dir: [-0.45, -0.35, 0.82] }, sun: { dir: [-0.45, -0.35, 0.82], r: 700, col: "#fffbe8" }, ridges: ["#8fa3b8", "#a9bccb"], grade: { lift: [0, 0, 0], gain: [1, 1, 1], sat: 1.05 } },
  dusk: { zenith: "#3c3f78", horizon: "#e88a5a", ground: "#5a4a40", fog: "#c97a62", fogNear: 3000, fogFar: 40000, amb: "#b58f9a", ambI: 0.95, hemiG: "#5a4438",
    key: { col: "#ffb27a", i: 0.8, dir: [-0.8, 0.4, 0.2] }, sun: { dir: [-0.85, 0.45, 0.05], r: 1300, col: "#ffd49a" }, ridges: ["#4b4670", "#6a5a80"], grade: { lift: [0.01, 0, 0.01], gain: [1.03, 0.98, 0.98], sat: 1.0 } },
  overcast: { zenith: "#9aa4ae", horizon: "#c9ced2", ground: "#7a7466", fog: "#c3c8cc", fogNear: 2500, fogFar: 30000, amb: "#e2e4e6", ambI: 1.15, hemiG: "#7a7466",
    key: { col: "#ffffff", i: 0.35, dir: [-0.2, -0.3, 0.9] }, ridges: ["#8c949c", "#a2a9af"], grade: { sat: 0.92 } },
};

// sky dome: vertical gradient zenith -> horizon -> ground, drawn behind everything, no fog
function skyDome(E) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { zen: { value: new THREE.Color(E.zenith) }, hor: { value: new THREE.Color(E.horizon) }, gnd: { value: new THREE.Color(E.ground) } },
    vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 zen; uniform vec3 hor; uniform vec3 gnd; varying vec3 vP;
      void main(){ float h = vP.z; vec3 c = h > 0.0 ? mix(hor, zen, pow(smoothstep(0.0, 0.75, h), 0.8)) : mix(hor, gnd, smoothstep(0.0, 0.06, -h));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }` });
  const m = new THREE.Mesh(new THREE.SphereGeometry(90000, 32, 16).rotateX(Math.PI / 2), mat); m.renderOrder = -10; m.frustumCulled = false; m.userData.noRay = true; m.name = "sky"; return m;
}
function stars(n, seed = 3) {
  const r = rng(seed), pos = [], col = [];
  for (let i = 0; i < n; i++) { const a = r() * Math.PI * 2, e = Math.asin(0.08 + 0.92 * r()), d = 80000; pos.push(Math.cos(a) * Math.cos(e) * d, Math.sin(a) * Math.cos(e) * d, Math.sin(e) * d); const b = 0.55 + 0.45 * r(); col.push(b, b, b * (0.9 + 0.1 * r())); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const m = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, fog: false, transparent: true, opacity: 0.85, depthWrite: false })); m.renderOrder = -9; m.userData.noRay = true; return m;
}
function disc(E, b) { // sun / moon: a flat disc facing the origin with a soft halo
  const g = G("celestial"), d = 85000, v = new THREE.Vector3(...b.dir).normalize().multiplyScalar(d);
  const core = new THREE.Mesh(new THREE.CircleGeometry(b.r, 48), unlit(b.col, { fog: false })); const halo = new THREE.Mesh(new THREE.CircleGeometry(b.r * 3.2, 48), unlit(b.col, { fog: false, opacity: 0.12 }));
  for (const m of [halo, core]) { m.position.copy(v); m.lookAt(0, 0, 0); m.renderOrder = -8; m.userData.noRay = true; g.add(m); } halo.position.multiplyScalar(1.001); return g;
}
// far mountain ridges: rings of jagged silhouettes at 25-45 km, coloured by the fog so they sit in the distance
function ridges(E, seed = 5) {
  const g = G("ridges"); (E.ridges || []).forEach((col, k) => {
    const R0 = 30000 + k * 12000, n = 160, pos = [], idx = []; const amp = 1300 + k * 1500, base = -50;
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, h = Math.max(0, 400 + fbm(Math.cos(a) * 3 + seed + k * 9, Math.sin(a) * 3, k, 4) * amp + amp * 0.55);
      pos.push(Math.cos(a) * R0, Math.sin(a) * R0, base, Math.cos(a) * R0, Math.sin(a) * R0, h); }
    for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, unlit(col, { side: "double", fog: false })); m.renderOrder = -7 + k * 0; m.userData.noRay = true; g.add(m);
  }); return g;
}
// build the environment of a world into its scene. returns { key, amb, hemi, update(f) }
export function buildEnv(scene, preset = "day", over = {}) {
  const E = Object.assign({}, ENV[preset] || ENV.day, over);
  scene.background = new THREE.Color(E.horizon);
  scene.fog = new THREE.Fog(E.fog, E.fogNear, E.fogFar);
  scene.add(skyDome(E));
  if (E.stars) scene.add(stars(900));
  if (E.moon) scene.add(disc(E, E.moon)); if (E.sun) scene.add(disc(E, E.sun));
  if (E.ridges && !E.noRidges) scene.add(ridges(E));
  const amb = new THREE.HemisphereLight(E.amb, E.hemiG || E.ground, E.ambI * 0.72 * Math.PI); amb.position.set(0, 0, 1); scene.add(amb);
  const key = new THREE.DirectionalLight(E.key.col, E.key.i * 0.42 * Math.PI); const kd = new THREE.Vector3(...E.key.dir).normalize();
  key.position.copy(kd).multiplyScalar(3000); key.target.position.set(0, 0, 0); scene.add(key, key.target);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -0.0004; key.shadow.normalBias = 1.2; key.shadow.radius = 3;
  const sc = key.shadow.camera; sc.left = -800; sc.right = 800; sc.top = 800; sc.bottom = -800; sc.near = 10; sc.far = 8000;
  // keep the shadow map around what the camera looks at (sharp shadows where they matter). The box size comes in steps and its
  // centre is snapped to whole shadow-map texels in the light's own frame, so a moving camera never makes shadow edges swim.
  const lz = kd.clone(), lx = new THREE.Vector3(0, 0, 1).cross(lz); if (lx.lengthSq() < 1e-6) lx.set(1, 0, 0); lx.normalize(); const ly = lz.clone().cross(lx).normalize();
  const fitShadow = (center, radius = 800) => { const R = Math.max(400, Math.ceil(radius / 200) * 200), tex = (2 * R) / key.shadow.mapSize.x;
    const c = new THREE.Vector3(center[0], center[1], center[2] || 0); const a = Math.round(c.dot(lx) / tex) * tex, b = Math.round(c.dot(ly) / tex) * tex, d = c.dot(lz);
    const cs = lx.clone().multiplyScalar(a).add(ly.clone().multiplyScalar(b)).add(lz.clone().multiplyScalar(d));
    key.target.position.copy(cs); key.position.copy(kd).multiplyScalar(4000).add(cs);
    sc.left = -R; sc.right = R; sc.top = R; sc.bottom = -R; sc.far = 9000; sc.updateProjectionMatrix(); key.target.updateMatrixWorld(); key.updateMatrixWorld(); };
  return { E, key, amb, fitShadow };
}
