/* Cảnh 3D nền + khu hiện vật. three.js r160 (ES module).
   Nhận trạng thái từ story.js qua window.__sceneBridge: { scene, active, flash }. */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const $ = (s) => document.querySelector(s);
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isMobile = matchMedia('(max-width: 820px)').matches;
const bridge = window.__sceneBridge || { scene: 'city', active: true, flash: 0 };
const rnd = (a, b) => a + Math.random() * (b - a);

/* ======================================================================
   1. NỀN: HÀ NỘI ĐÊM 19-12-1946
   ====================================================================== */
const canvas = $('#bg3d');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isMobile, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, isMobile ? 1.5 : 2));
renderer.setSize(innerWidth, innerHeight);
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x0b1120, 0.0075);
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 1400);
camera.position.set(0, 34, 80);

function canvasTex(draw, w = 64, h = w) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const soft = (inner, mid) => canvasTex((g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, inner); gr.addColorStop(.25, mid); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, w, w);
});
const dotTex = soft('rgba(255,255,255,1)', 'rgba(255,255,255,.35)');

// bầu trời
const skyU = { top: { value: new THREE.Color(0x02040a) }, hor: { value: new THREE.Color(0x111a2e) } };
scene.add(new THREE.Mesh(new THREE.SphereGeometry(700, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader: 'uniform vec3 top; uniform vec3 hor; varying vec3 vP; void main(){ float h = clamp(vP.y*1.6+0.06,0.0,1.0); gl_FragColor = vec4(mix(hor, top, pow(h,0.55)),1.0);\n#include <colorspace_fragment>\n}'
})));

// ánh sáng (r160 dùng đơn vị vật lý)
scene.add(new THREE.AmbientLight(0x4a5a80, .55));
const moonLight = new THREE.DirectionalLight(0xa9bbff, 1.0); moonLight.position.set(-30, 60, -60); scene.add(moonLight);
const warm = new THREE.HemisphereLight(0xffb060, 0x000000, 0); scene.add(warm);
const blast = new THREE.PointLight(0xff8a3a, 0, 140, 1); scene.add(blast);

// mặt đất, đường
const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: 0x0a0d14, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; scene.add(ground);

// hồ (gợi Hồ Gươm phía xa bên trái)
const lake = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshStandardMaterial({ color: 0x0f1a2c, roughness: .15, metalness: .6 }));
lake.rotation.x = -Math.PI / 2; lake.scale.set(26, 46, 1); lake.position.set(-52, .05, -150); scene.add(lake);
const inLake = (x, z) => ((x + 52) / 32) ** 2 + ((z + 150) / 52) ** 2 < 1;

/* --- nhà ống: thân tường + mái ngói dốc hai phía, mặt hồi hướng ra phố --- */
function gableHouseGeo() {
  const s = new THREE.Shape();
  s.moveTo(-.5, 0); s.lineTo(.5, 0); s.lineTo(.5, 1); s.lineTo(0, 1.32); s.lineTo(-.5, 1); s.lineTo(-.5, 0);
  const g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false });
  g.translate(0, 0, -.5);
  const pos = g.attributes.position, col = [];
  for (let i = 0; i < pos.count; i++) {
    const roof = pos.getY(i) > 1.001;             // đỉnh mái
    const c = roof ? [0.30, 0.14, 0.10] : [0.30, 0.30, 0.32];  // ngói đỏ sẫm / tường vôi
    col.push(...c);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g.toNonIndexed();
}
function flatHouseGeo() {
  const g = new THREE.BoxGeometry(1, 1, 1); g.translate(0, .5, 0);
  const col = []; for (let i = 0; i < g.attributes.position.count; i++) col.push(0.30, 0.30, 0.31);
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
}
const houseMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95, flatShading: true });
const MAXH = isMobile ? 900 : 1700;
const gable = new THREE.InstancedMesh(gableHouseGeo(), houseMat, MAXH);
const flat = new THREE.InstancedMesh(flatHouseGeo(), houseMat, Math.round(MAXH * .4));
const winMax = isMobile ? 1600 : 3200;
const winGeo = new THREE.PlaneGeometry(1, 1);
const winMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
const wins = new THREE.InstancedMesh(winGeo, winMat, winMax);
const tree = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x15241a, roughness: 1, flatShading: true }), 600);
const halo = []; // quầng sáng nhỏ quanh cửa sổ
const tint = new THREE.Color();
const warmCols = [0xffc977, 0xffa94d, 0xffe2a8, 0xffb36b].map(c => new THREE.Color(c));

const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3();
let nG = 0, nF = 0, nW = 0, nT = 0;

function addWindow(x, y, z, rotY) {
  if (nW >= winMax) return;
  e.set(0, rotY, 0); q.setFromEuler(e); p.set(x, y, z); s.set(.7, 1.05, 1);
  m4.compose(p, q, s); wins.setMatrixAt(nW, m4);
  const c = warmCols[(Math.random() * warmCols.length) | 0];
  wins.setColorAt(nW, tint.copy(c).multiplyScalar(rnd(.55, 1)));
  nW++; halo.push(x, y, z);
}
// một ngôi nhà: mặt tiền hướng về phố theo hướng `face` (vector đơn vị trong XZ)
function addHouse(cx, cz, w, d, rotY) {
  const floors = Math.random() < .55 ? 1 : (Math.random() < .75 ? 2 : 3);
  const h = 3.2 * floors + rnd(0, .6);
  const isGable = Math.random() < .72;
  e.set(0, rotY, 0); q.setFromEuler(e); p.set(cx, 0, cz); s.set(w, h, d); m4.compose(p, q, s);
  const mesh = isGable ? gable : flat;
  const idx = isGable ? nG++ : nF++;
  if ((isGable && nG > MAXH) || (!isGable && nF > flat.count)) return;
  mesh.setMatrixAt(idx, m4);
  mesh.setColorAt(idx, tint.setRGB(rnd(.75, 1.05), rnd(.72, 1), rnd(.7, .95)));
  // cửa sổ trên mặt tiền (mặt +z cục bộ)
  const fx = Math.sin(rotY), fz = Math.cos(rotY);
  for (let f = 0; f < floors; f++) {
    const n = w > 4 ? 2 : 1;
    for (let k = 0; k < n; k++) {
      if (Math.random() > .7) continue;
      const off = n === 1 ? 0 : (k ? .22 : -.22) * w;
      const lx = off, lz = d / 2 + .06;
      addWindow(cx + lx * Math.cos(rotY) + lz * fx, 1.7 + f * 3.2, cz - lx * Math.sin(rotY) + lz * fz, rotY);
    }
  }
}
// phố dọc (theo trục z) tại x = ±0, ±46, ±92...; phố ngang tại các z
const streetsX = [-138, -92, -46, 0, 46, 92, 138];
const streetsZ = [20, -40, -100, -160, -220, -280];
for (const sx of streetsX) {
  for (const side of [-1, 1]) {
    let z = 18;
    while (z > -300) {
      const w = rnd(3, 4.6), d = rnd(9, 15);
      const nearCross = streetsZ.some(cz => Math.abs(z - cz) < 5);
      const cx = sx + side * (5 + d / 2);
      if (!nearCross && !inLake(cx, z) && Math.random() > .06) addHouse(cx, z - w / 2, w, d, side > 0 ? -Math.PI / 2 : Math.PI / 2);
      z -= w + (Math.random() < .12 ? rnd(2, 6) : .15);
    }
  }
}
for (const sz of streetsZ) {
  for (const side of [-1, 1]) {
    for (let bx = 0; bx < streetsX.length - 1; bx++) {
      let x = streetsX[bx] + 22;
      const end = streetsX[bx + 1] - 22;
      while (x < end) {
        const w = rnd(3, 4.6), d = rnd(8, 12);
        const cz = sz + side * (5 + d / 2);
        if (!inLake(x, cz) && Math.random() > .1) addHouse(x + w / 2, cz, w, d, side > 0 ? Math.PI : 0);
        x += w + .15;
      }
    }
  }
}
// cây dọc phố
for (const sx of streetsX) for (let z = 14; z > -300; z -= rnd(10, 16)) {
  for (const side of [-1, 1]) {
    if (nT >= 600 || Math.random() < .35 || (sx === 0 && z > -30)) continue;
    const r = rnd(1.5, 2.4); p.set(sx + side * 4.2, 2.6 + r * .7, z); s.set(r, r * 1.1, r); q.identity(); m4.compose(p, q, s); tree.setMatrixAt(nT++, m4);
  }
}
// cây quanh hồ
for (let a = 0; a < Math.PI * 2; a += .22) {
  if (nT >= 600) break; const r = rnd(2.8, 4.2);
  p.set(-52 + Math.cos(a) * 31, 3 + r * .5, -150 + Math.sin(a) * 51); s.set(r, r * 1.2, r); q.identity(); m4.compose(p, q, s); tree.setMatrixAt(nT++, m4);
}
gable.count = Math.min(nG, MAXH); flat.count = Math.min(nF, flat.count); wins.count = nW; tree.count = nT;
[gable, flat, wins, tree].forEach(m => { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; scene.add(m); });

// đèn đường thưa (đèn sợi đốt), quầng cửa sổ
const lampPos = [];
for (let z = 14; z > -300; z -= 18) lampPos.push(4.4, 4.6, z, -4.4, 4.6, z - 9);
const haloGeo = new THREE.BufferGeometry(); haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(halo.concat(lampPos), 3));
const haloMat = new THREE.PointsMaterial({ size: 4, map: dotTex, color: 0xffb35c, transparent: true, depthWrite: false, opacity: .5, blending: THREE.AdditiveBlending });
scene.add(new THREE.Points(haloGeo, haloMat));

// sao
const sp = [];
for (let i = 0; i < 2600; i++) {
  const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * .92), r = 600;
  sp.push(r * Math.sin(ph) * Math.cos(th), r * Math.cos(ph) + 10, r * Math.sin(ph) * Math.sin(th));
}
const starGeo = new THREE.BufferGeometry(); starGeo.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
const starMat = new THREE.PointsMaterial({ size: 2.2, map: dotTex, color: 0xdfe6ff, transparent: true, depthWrite: false, fog: false, opacity: .4, blending: THREE.AdditiveBlending });
scene.add(new THREE.Points(starGeo, starMat));

// vành trăng lưỡi liềm và hai ngôi sao hai bên đuôi trăng
const moonTex = canvasTex((g) => {
  const glow = g.createRadialGradient(256, 256, 60, 256, 256, 256);
  glow.addColorStop(0, 'rgba(255,236,190,.3)'); glow.addColorStop(1, 'rgba(255,236,190,0)');
  g.fillStyle = glow; g.fillRect(0, 0, 512, 512);
  const m = document.createElement('canvas'); m.width = m.height = 512; const mg = m.getContext('2d');
  mg.fillStyle = '#fff3d4'; mg.beginPath(); mg.arc(256, 256, 120, 0, Math.PI * 2); mg.fill();
  mg.globalCompositeOperation = 'destination-out'; mg.beginPath(); mg.arc(306, 222, 112, 0, Math.PI * 2); mg.fill();
  g.shadowColor = 'rgba(255,240,200,.9)'; g.shadowBlur = 30; g.drawImage(m, 0, 0);
}, 512);
const sparkTex = canvasTex((g) => {
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); gr.addColorStop(0, '#fff'); gr.addColorStop(.15, 'rgba(220,235,255,.8)'); gr.addColorStop(1, 'rgba(200,220,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2; g.beginPath(); g.moveTo(64, 6); g.lineTo(64, 122); g.moveTo(6, 64); g.lineTo(122, 64); g.stroke();
}, 128);
const omenGroup = new THREE.Group(); omenGroup.position.set(0, 70, -170); scene.add(omenGroup);
const moonMat = new THREE.SpriteMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false, opacity: 0, rotation: -.5 });
const moon = new THREE.Sprite(moonMat); moon.scale.set(52, 52, 1); omenGroup.add(moon);
const omenStars = [-1, 1].map(side => {
  const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: sparkTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  st.position.set(side * 30, -14, 0); st.scale.set(11, 11, 1); omenGroup.add(st); return st;
});

// rạng đông lạnh, xám xanh (sáng 20-12 có sương, không hồng)
const dawnGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft('rgba(200,170,140,1)', 'rgba(150,140,140,.35)'), transparent: true, depthWrite: false, fog: false, opacity: 0 }));
dawnGlow.position.set(0, -10, -360); dawnGlow.scale.set(900, 220, 1); scene.add(dawnGlow);

// chớp lửa, đạn vạch, tàn lửa
const flashTex = soft('rgba(255,250,230,1)', 'rgba(255,170,70,.55)');
const flashes = Array.from({ length: 50 }, () => {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: flashTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  sp.visible = false; sp.userData = { life: 0, max: 1, size: 1 }; scene.add(sp); return sp;
});
const tracers = Array.from({ length: 26 }, () => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, 0, 0], 3));
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: 0xffd28a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending }));
  l.visible = false; l.userData = { life: 0, p: new THREE.Vector3(), v: new THREE.Vector3() }; scene.add(l); return l;
});
const emberN = 500, ep = new Float32Array(emberN * 3), ev = [];
for (let i = 0; i < emberN; i++) { ep[i * 3] = rnd(-110, 110); ep[i * 3 + 1] = rnd(0, 40); ep[i * 3 + 2] = rnd(-250, 0); ev.push(rnd(.6, 2.8)); }
const emberGeo = new THREE.BufferGeometry(); emberGeo.setAttribute('position', new THREE.BufferAttribute(ep, 3));
const emberMat = new THREE.PointsMaterial({ size: .7, map: dotTex, color: 0xff8c42, transparent: true, depthWrite: false, opacity: 0, blending: THREE.AdditiveBlending });
scene.add(new THREE.Points(emberGeo, emberMat));

// các cảnh
const SCENES = {
  city:     { city: 1,  gun: 0,   stars: .35, moon: 0,   dawn: 0, cam: [0, 34, 80],  look: [0, 0, -100] },
  evening:  { city: 1,  gun: 0,   stars: .4,  moon: 0,   dawn: 0, cam: [0, 14, 34],  look: [0, 3, -90] },
  blackout: { city: 0,  gun: .3,  stars: .65, moon: 0,   dawn: 0, cam: [0, 10, 18],  look: [0, 4, -90] },
  fire:     { city: 0,  gun: 1,   stars: .5,  moon: 0,   dawn: 0, cam: [0, 26, 46],  look: [0, 0, -110] },
  omen:     { city: 0,  gun: .06, stars: .8,  moon: 1,   dawn: .1, cam: [0, 2.5, 10], look: [0, 52, -160] },
  novel:    { city: 0,  gun: .7,  stars: .3,  moon: 0,   dawn: 0, cam: [0, 8, 22],   look: [0, 4, -80] },
  dawn:     { city: .1, gun: 0,   stars: .1,  moon: .3,  dawn: 1, cam: [0, 9, 36],   look: [0, 10, -120] },
};
const S = { city: 1, gun: 0, stars: .35, moon: 0, dawn: 0 };
let T = SCENES.city;
const camTarget = new THREE.Vector3(...T.cam), lookGoal = new THREE.Vector3(...T.look), lookTarget = lookGoal.clone();
const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
addEventListener('pointermove', ev => { mouse.x = ev.clientX / innerWidth - .5; mouse.y = ev.clientY / innerHeight - .5; });
const nightHor = new THREE.Color(0x111a2e), dawnHor = new THREE.Color(0x4a5566), nightTop = new THREE.Color(0x02040a), dawnTop = new THREE.Color(0x1a2338);
const flashEl = $('#flash');
let last = performance.now(), flashLevel = 0;

function spawnFlash(big) {
  const f = flashes.find(x => !x.visible); if (!f) return;
  const x = rnd(-100, 100), z = rnd(-220, -20), y = big ? rnd(6, 12) : rnd(1, 10);
  f.position.set(x, y, z); f.visible = true;
  f.userData.life = 0; f.userData.max = big ? rnd(.6, 1) : rnd(.08, .3); f.userData.size = big ? rnd(45, 80) : rnd(5, 12);
  f.material.color.setHex(big ? 0xff9a4a : (Math.random() < .5 ? 0xfff2c8 : 0xffb060));
  if (big) { blast.position.set(x, y + 4, z + 10); blast.intensity = 900; flashLevel = Math.max(flashLevel, .5); }
}
function spawnTracer() {
  const t = tracers.find(x => !x.visible); if (!t) return;
  t.visible = true; t.userData.life = 0; t.userData.p.set(rnd(-90, 90), rnd(1, 7), rnd(-200, -20));
  const a = Math.random() * Math.PI * 2; t.userData.v.set(Math.cos(a) * 90, rnd(6, 46), Math.sin(a) * 60);
}

function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  const nt = SCENES[bridge.scene];
  if (nt && nt !== T) { T = nt; camTarget.set(...T.cam); lookGoal.set(...T.look); }
  if (bridge.flash) { flashLevel = Math.max(flashLevel, bridge.flash); bridge.flash = 0; }
  if (!bridge.active) return;  // nền bị giấy che kín: không vẽ

  const k = 1 - Math.exp(-dt * 1.6);
  const goingDark = T.city < S.city - .02;
  S.city += (T.city - S.city) * (goingDark ? k * .5 : k);
  for (const key of ['gun', 'stars', 'moon', 'dawn']) S[key] += (T[key] - S[key]) * k;
  // “bóng điện lu rồi tắt”: chập chờn trong lúc tắt
  const flick = goingDark && S.city > .05 && !reduce ? (Math.random() < .3 ? .1 : 1) : 1;
  winMat.opacity = S.city * flick;
  haloMat.opacity = S.city * flick * .6;
  warm.intensity = S.city * .3 * flick;
  starMat.opacity = S.stars * (.85 + Math.sin(now * .002) * .1);
  moonMat.opacity = S.moon;
  omenStars.forEach((st, i) => { st.material.opacity = S.moon * (.8 + Math.sin(now * .004 + i * 2) * .2); st.material.rotation = now * .0002 * (i ? 1 : -1); });
  dawnGlow.material.opacity = S.dawn * .35;
  skyU.hor.value.copy(nightHor).lerp(dawnHor, S.dawn);
  skyU.top.value.copy(nightTop).lerp(dawnTop, S.dawn);
  scene.fog.color.copy(skyU.hor.value).multiplyScalar(.92);

  if (S.gun > .02 && !reduce) {
    if (Math.random() < S.gun * dt * 40) spawnFlash(false);
    if (Math.random() < S.gun * dt * 10) spawnTracer();
    if (S.gun > .45 && Math.random() < S.gun * dt * 1.1) spawnFlash(true);
  }
  for (const f of flashes) {
    if (!f.visible) continue; const u = f.userData; u.life += dt;
    const pr = u.life / u.max; if (pr >= 1) { f.visible = false; continue; }
    f.material.opacity = (1 - pr) * (pr < .15 ? pr / .15 : 1); const sc = u.size * (.6 + pr * .8); f.scale.set(sc, sc, 1);
  }
  for (const t of tracers) {
    if (!t.visible) continue; const u = t.userData; u.life += dt;
    if (u.life > .7) { t.visible = false; continue; }
    const a = t.geometry.attributes.position.array, l0 = u.life, l1 = Math.max(0, u.life - .06);
    a[0] = u.p.x + u.v.x * l0; a[1] = u.p.y + u.v.y * l0; a[2] = u.p.z + u.v.z * l0;
    a[3] = u.p.x + u.v.x * l1; a[4] = u.p.y + u.v.y * l1; a[5] = u.p.z + u.v.z * l1;
    t.geometry.attributes.position.needsUpdate = true; t.material.opacity = (1 - u.life / .7) * Math.min(1, S.gun * 1.5);
  }
  blast.intensity *= Math.exp(-dt * 5);
  emberMat.opacity = S.gun * .8;
  if (S.gun > .02) {
    const pa = emberGeo.attributes.position.array;
    for (let i = 0; i < emberN; i++) { pa[i * 3 + 1] += ev[i] * dt * (.3 + S.gun); if (pa[i * 3 + 1] > 45) pa[i * 3 + 1] = 0; }
    emberGeo.attributes.position.needsUpdate = true;
  }
  flashLevel *= Math.exp(-dt * 6); flashEl.style.opacity = flashLevel.toFixed(3);

  mouse.sx += (mouse.x - mouse.sx) * k; mouse.sy += (mouse.y - mouse.sy) * k;
  camera.position.lerp(camTarget, k * .9);
  lookTarget.lerp(lookGoal, k * .9);
  const lookAmt = T === SCENES.omen ? 50 : 12;
  camera.lookAt(lookTarget.x + mouse.sx * lookAmt, lookTarget.y - mouse.sy * lookAmt * .6, lookTarget.z);
  renderer.render(scene, camera);
}
requestAnimationFrame(tick);
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });

/* ======================================================================
   2. KHU HIỆN VẬT: CHIẾN SĨ ÔM BOM BA CÀNG
   Bật khi assets/config.js có moHinh3D. Thêm ?bientap vào URL để kéo-thả thử file .glb.
   ====================================================================== */
const CFG = window.TQKC_CONFIG || {};
const editMode = new URLSearchParams(location.search).has('bientap');
const stage = $('#artStage'), aCanvas = $('#artCanvas'), loadingEl = $('#artLoading'), pctEl = $('#artPct');
let viewer = null;

function makeViewer() {
  if (viewer) return viewer;
  const r = new THREE.WebGLRenderer({ canvas: aCanvas, antialias: true, alpha: true });
  r.setPixelRatio(Math.min(devicePixelRatio, 2));
  r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.5;
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
  const sc = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(35, 1, .01, 200);
  // môi trường phản chiếu dựng tại chỗ, không tải mạng
  const env = canvasTex((g) => {
    const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, '#3a3530'); gr.addColorStop(.48, '#cdb89a'); gr.addColorStop(.52, '#2a241e'); gr.addColorStop(1, '#0c0b0a');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256); g.fillStyle = 'rgba(255,240,210,.95)'; g.beginPath(); g.ellipse(150, 70, 40, 26, 0, 0, Math.PI * 2); g.fill();
  }, 512, 256);
  env.mapping = THREE.EquirectangularReflectionMapping;
  sc.environment = new THREE.PMREMGenerator(r).fromEquirectangular(env).texture;
  sc.add(new THREE.HemisphereLight(0xfff1dc, 0x4a3c2c, 2.2));
  const key = new THREE.SpotLight(0xffe2b8, 190, 0, Math.PI / 6, .5, 2); key.position.set(3, 6, 4); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); sc.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xb9c6ea, 2); rim.position.set(-4, 3, -5); sc.add(rim);
  const floor = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.ShadowMaterial({ opacity: .45 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; sc.add(floor);
  // đèn phụ gắn theo máy quay: xoay tới mặt nào cũng đủ sáng
  const fill = new THREE.DirectionalLight(0xffecd2, 2.6); fill.position.set(-1.2, 1.4, 1); cam.add(fill, fill.target); fill.target.position.set(0, 0, -4); sc.add(cam);
  const ctl = new OrbitControls(cam, aCanvas);
  // không giữ mất thao tác cuộn trang: chuột chỉ phóng to sau khi bấm vào mô hình, cảm ứng vuốt dọc vẫn cuộn trang
  aCanvas.style.touchAction = 'pan-y';
  let picked = false;
  aCanvas.addEventListener('pointerdown', () => { picked = true; });
  stage.addEventListener('pointerleave', () => { picked = false; });
  stage.addEventListener('wheel', ev => { if (!picked && !document.fullscreenElement) ev.stopImmediatePropagation(); }, { capture: true, passive: true });
  ctl.enableDamping = true; ctl.autoRotate = !reduce; ctl.autoRotateSpeed = 1.2; ctl.enablePan = false;
  const holder = new THREE.Group(); sc.add(holder);
  let visible = false;
  new IntersectionObserver(es => { visible = es[es.length - 1].isIntersecting; }).observe(stage);
  const size = () => { const w = stage.clientWidth, h = stage.clientHeight; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); };
  addEventListener('resize', size); new ResizeObserver(size).observe(stage); size();
  (function loop() { requestAnimationFrame(loop); if (!visible) return; ctl.update(); r.render(sc, cam); })();
  viewer = { r, sc, cam, ctl, holder, key, home: null };
  return viewer;
}

function showModel(gltf, label) {
  stage.classList.add('has-model');
  const v = makeViewer();
  v.holder.clear();
  const obj = gltf.scene;
  obj.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  const box = new THREE.Box3().setFromObject(obj), sz = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const k = 2 / Math.max(sz.x, sz.y, sz.z);
  obj.scale.setScalar(k); obj.position.set(-c.x * k, -box.min.y * k, -c.z * k);
  v.holder.add(obj);
  const h = sz.y * k;
  const fitH = Math.max(h, Math.max(sz.x, sz.z) * k / v.cam.aspect);
  const dist = (fitH / 2) / Math.tan(THREE.MathUtils.degToRad(v.cam.fov / 2)) * 1.3;
  v.ctl.target.set(0, h * .5, 0);
  v.cam.position.set(-dist * .52, h * .66, dist * .85); // góc 3/4: thấy rõ mặt, bom chĩa sang phải
  v.ctl.minDistance = dist * .35; v.ctl.maxDistance = dist * 2.5; v.ctl.update();
  v.home = { p: v.cam.position.clone(), t: v.ctl.target.clone() };
  v.key.target.position.set(0, h * .5, 0);
  $('#artUi').hidden = false;
  $('#artRotate').setAttribute('aria-pressed', v.ctl.autoRotate);
  $('#artSrc').textContent = 'Mô hình 3D dựng minh họa';
  $('#artCap').textContent = label || 'Mô hình 3D minh họa: Chiến sĩ ôm bom ba càng.';
}

function gltfLoader() {
  const l = new GLTFLoader(); const d = new DRACOLoader();
  d.setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/'); l.setDRACOLoader(d);
  return l;
}
if (CFG.moHinh3D) {
  // chỉ tải khi người đọc đến gần khu hiện vật
  const io = new IntersectionObserver(es => {
    if (!es.some(e => e.isIntersecting)) return; io.disconnect();
    loadingEl.hidden = false;
    gltfLoader().load(isMobile && CFG.moHinh3DNhe ? CFG.moHinh3DNhe : CFG.moHinh3D, g => { loadingEl.hidden = true; showModel(g); },
      ev => { if (ev.total) pctEl.textContent = Math.round(ev.loaded / ev.total * 100) + '%'; },
      err => { loadingEl.hidden = true; console.warn('Không tải được mô hình 3D:', err); });
  }, { rootMargin: '600px' });
  io.observe(stage);
}
if (editMode) {
  $('#phDrop').hidden = false;
  ['dragenter', 'dragover'].forEach(n => stage.addEventListener(n, ev => { ev.preventDefault(); stage.classList.add('drag'); }));
  ['dragleave', 'drop'].forEach(n => stage.addEventListener(n, ev => { ev.preventDefault(); stage.classList.remove('drag'); }));
  stage.addEventListener('drop', ev => {
    const f = ev.dataTransfer.files[0]; if (!f || !/\.(glb|gltf)$/i.test(f.name)) return;
    f.arrayBuffer().then(buf => gltfLoader().parse(buf, '', g => showModel(g, 'Xem thử: ' + f.name)));
  });
}
$('#artRotate').addEventListener('click', ev => {
  const on = ev.currentTarget.getAttribute('aria-pressed') !== 'true';
  ev.currentTarget.setAttribute('aria-pressed', on); if (viewer) viewer.ctl.autoRotate = on;
});
function resetView() {
  if (!viewer || !viewer.home) return;
  viewer.cam.position.copy(viewer.home.p); viewer.ctl.target.copy(viewer.home.t); viewer.ctl.update();
}
$('#artReset').addEventListener('click', resetView);
aCanvas.addEventListener('dblclick', resetView);
if (!stage.requestFullscreen) $('#artFull').parentElement.hidden = true; // iPhone không hỗ trợ
$('#artFull').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen(); else if (stage.requestFullscreen) stage.requestFullscreen();
});
