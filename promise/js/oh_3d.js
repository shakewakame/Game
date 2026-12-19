// 3D 化・第1段階：three.js で、床・壁・植えこみ・レオ・敵を「簡単な形の組み合わせ」で描く
// ゲームの中身（当たり判定・操作）は今のまま。描く部分だけを置きかえる。
// 予兆の線・数字・照準・エデンのレーダーなどは、今までどおり上の 2D キャンバスに描く（同じカメラの計算 P3 を使うので、位置がぴったり重なる）
// 戻し方：アドレスに ?r=2d をつけると、前の 2D の描き方になる
// 座標：ゲームの (x, y, 高さ z) → three.js の (X = x, Y = z, Z = y)
'use strict';
const R3D = { want: true, active: false, failed: false, objs: new Map(), t: 0 };
try { if (new URLSearchParams(location.search).get('r') === '2d') R3D.want = false; } catch (e) { }

const C3 = {
  fog: 0xd8dfe9, floor: 0xd9dee6, wallBack: 0xeef1f6, wallSide: 0xc9cfda, wallLine: 0xff3c50,
  white: 0xeef1f6, side: 0xb9c0cc, dark: 0x1a1d25, red: 0xff2240, cyan: 0x7fe8ff, gold: 0xffd36b,
  coat: 0x2d5aa8, trim: 0xd8b25a, skin: 0xf3dcc8, hair: 0x1b1e28, boot: 0x16181f,
  pot: 0xeef1f6, potSide: 0xb9c0cc, soil: 0x7f9e8a, trunk: 0x8a7a6a, leaf: 0x7fae8f, leaf2: 0xa9d4b8,
};

// ---------- 準備 ----------
function r3dInit() {
  if (R3D.active || R3D.failed || !R3D.want || !window.THREE) return R3D.active;
  try {
    const T = THREE;
    const cv = document.createElement('canvas'); cv.id = 'cv3';
    cv.style.cssText = 'position:absolute;inset:0;display:block;width:100%;height:100%';
    ocv.parentElement.insertBefore(cv, ocv);
    const rd = new T.WebGLRenderer({ canvas: cv, antialias: true, powerPreference: 'high-performance' });
    rd.setPixelRatio(Math.min(ODPR, 1.5));
    rd.shadowMap.enabled = true; rd.shadowMap.type = T.PCFSoftShadowMap;
    rd.toneMapping = T.ACESFilmicToneMapping; rd.toneMappingExposure = 1.0;
    rd.outputColorSpace = T.SRGBColorSpace;
    const sc = new T.Scene();
    sc.background = new T.Color(C3.fog);
    sc.fog = new T.Fog(C3.fog, 700, 2300);   // 奥ほど霧に溶ける（奥行き）
    const cam = new T.PerspectiveCamera(40, 1, 10, 6000);
    // 光：静かな曇り空のような、少し青い空の光。主光はほんの少しあたたかく（影を落とす）
    // うしろ（画面の奥）から青白い縁の光を当てて、髪や肩の輪郭を浮かせる
    sc.add(new T.HemisphereLight(0xe4ecff, 0x7d8596, 1.25));
    const sun = new T.DirectionalLight(0xfff2e2, 2.0);
    sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024);
    const S = sun.shadow.camera; S.left = -520; S.right = 520; S.top = 520; S.bottom = -520; S.near = 10; S.far = 1600;
    sun.shadow.bias = -0.0006; sun.shadow.radius = 4;
    sc.add(sun); sc.add(sun.target);
    const rim = new T.DirectionalLight(0xa8ccff, 1.1); sc.add(rim); sc.add(rim.target);
    R3D.rim = rim;
    Object.assign(R3D, { T, cv, rd, sc, cam, sun, active: true });
    r3dFxInit();
    r3dWorld();
    ohResize3();
    addEventListener('resize', ohResize3);
  } catch (e) { console.warn('3D を使えないので 2D で描きます', e); R3D.failed = true; R3D.active = false; }
  return R3D.active;
}
function ohResize3() { if (R3D.rd) { R3D.rd.setPixelRatio((R3D.low || 0) >= 2 ? 1 : Math.min(ODPR, 1.5)); R3D.rd.setSize(OW, OH, false); } }

// よく使う材質と形
const M3 = {};
function mat(col, o = {}) {
  const k = col + JSON.stringify(o);
  if (o.own) return new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.55, metalness: 0.05 }, o.p || {}));
  return M3[k] || (M3[k] = new THREE.MeshStandardMaterial(Object.assign({ color: col, roughness: 0.55, metalness: 0.05 }, o.p || {})));
}
function glow(col) {   // 光る部分：色を明るさ 2.2 倍にしておく（にじみ＝ブルームが拾う。普通に描くときは 1 で止まるので見た目は同じ）
  if (M3['g' + col]) return M3['g' + col];
  const m = new THREE.MeshBasicMaterial({ color: col, toneMapped: false, fog: false }); m.color.multiplyScalar(2.2);
  return (M3['g' + col] = m);
}
function mesh(geo, m, shadow = true) { const x = new THREE.Mesh(geo, m); x.castShadow = shadow; x.receiveShadow = false; return x; }
// 2点を結ぶ円柱（脚・腕）。毎フレーム向きを直す
const _v1 = () => new THREE.Vector3(), UPV = () => new THREE.Vector3(0, 1, 0);
function limb(r, m) { const g = new THREE.CylinderGeometry(r, r * 0.85, 1, 8); g.translate(0, 0.5, 0); return mesh(g, m); }
function setLimb(L, a, b) {   // a, b：three の座標
  const d = R3D._d || (R3D._d = new THREE.Vector3()); d.subVectors(b, a);
  const len = d.length(); L.position.copy(a); L.scale.set(1, Math.max(0.01, len), 1);
  L.quaternion.setFromUnitVectors(R3D._up || (R3D._up = new THREE.Vector3(0, 1, 0)), d.normalize());
}

// ---------- 動かない世界：床・壁・植えこみ ----------
function r3dWorld() {
  const T = THREE, sc = R3D.sc;
  // 床：細い格子と、ところどころの光る線。少しつやのある白いタイル
  const k = 0.5, tc = document.createElement('canvas'); tc.width = ARENA.w * k; tc.height = ARENA.h * k;
  const g = tc.getContext('2d');
  g.fillStyle = '#d4dae3'; g.fillRect(0, 0, tc.width, tc.height);
  g.strokeStyle = 'rgba(60,70,90,.16)'; g.lineWidth = 1;
  for (let x = 0; x <= ARENA.w; x += 80) { g.beginPath(); g.moveTo(x * k, 0); g.lineTo(x * k, tc.height); g.stroke(); }
  for (let y = 0; y <= ARENA.h; y += 80) { g.beginPath(); g.moveTo(0, y * k); g.lineTo(tc.width, y * k); g.stroke(); }
  g.strokeStyle = 'rgba(80,200,255,.45)'; g.lineWidth = 1.5;
  for (let x = 100; x < ARENA.w; x += 400) { g.beginPath(); g.moveTo(x * k, 0); g.lineTo(x * k, tc.height); g.stroke(); }
  const tex = new T.CanvasTexture(tc); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = R3D.rd.capabilities.getMaxAnisotropy();
  const fm = new T.MeshStandardMaterial({ map: tex, roughness: 0.3, metalness: 0.05 });
  wetFloor(fm);
  const floor = new T.Mesh(new T.PlaneGeometry(ARENA.w, ARENA.h), fm);
  floor.rotation.x = -Math.PI / 2; floor.position.set(ARENA.w / 2, 0, ARENA.h / 2); floor.receiveShadow = true; sc.add(floor);
  R3D.floor = floor;
  // 床の外（霧の中へ続く）
  const out = new T.Mesh(new T.PlaneGeometry(9000, 9000), new T.MeshStandardMaterial({ color: 0xc6ccd6, roughness: 0.9 }));
  out.rotation.x = -Math.PI / 2; out.position.set(ARENA.w / 2, -0.5, ARENA.h / 2); out.receiveShadow = true; sc.add(out);
  R3D.outer = out;
  // 壁：白いセラミックの壁。上の縁に細い赤い光
  const WH = 70, th = 14;
  const wall = (x, z, w, d, col) => {
    const m = mesh(new T.BoxGeometry(w, WH, d), mat(col)); m.position.set(x, WH / 2, z); m.receiveShadow = true; sc.add(m);
    const l = new T.Mesh(new T.BoxGeometry(w + 0.5, 1.6, d + 0.5), glow(C3.wallLine)); l.position.set(x, WH + 0.8, z); sc.add(l);
  };
  wall(ARENA.w / 2, -th / 2, ARENA.w + th * 2, th, C3.wallBack);
  wall(-th / 2, ARENA.h / 2, th, ARENA.h, C3.wallSide);
  wall(ARENA.w + th / 2, ARENA.h / 2, th, ARENA.h, C3.wallSide);
  // 植えこみ：円柱の鉢、土、細い幹、丸い葉
  for (let gx = 200; gx < ARENA.w; gx += 400) for (let gy = 240; gy < ARENA.h; gy += 480) {
    const p = new T.Group(); p.position.set(gx, 0, gy);
    const pot = mesh(new T.CylinderGeometry(34, 32, 14, 28), [mat(C3.potSide), mat(C3.pot), mat(C3.pot)]); pot.position.y = 7; pot.receiveShadow = true; p.add(pot);
    const soil = mesh(new T.CylinderGeometry(27, 27, 1, 24), mat(C3.soil, { p: { roughness: 0.95 } }), false); soil.position.y = 14.2; p.add(soil);
    const tr = mesh(new T.CylinderGeometry(1.6, 2.2, 48, 6), mat(C3.trunk)); tr.position.y = 38; p.add(tr);
    const lf = mesh(new T.IcosahedronGeometry(22, 1), mat(C3.leaf, { p: { roughness: 0.8, flatShading: true } })); lf.position.y = 62; lf.scale.set(1, 0.85, 1); p.add(lf);
    const lf2 = mesh(new T.IcosahedronGeometry(12, 1), mat(C3.leaf2, { p: { roughness: 0.8, flatShading: true } })); lf2.position.set(-7, 70, -5); p.add(lf2);
    sc.add(p);
  }
}

// ---------- レオ：3頭身。黒いくせ毛、金の縁の青い外套、黒い長靴 ----------
function makeLeo() {
  const T = THREE, g = new T.Group(), body = new T.Group(); g.add(body);
  const legL = mesh(new T.CapsuleGeometry(2.6, 6, 4, 8), mat(C3.boot)), legR = legL.clone();
  legL.position.set(0, 4.5, -3.6); legR.position.set(0, 4.5, 3.6); body.add(legL, legR);
  const coat = mesh(new T.CylinderGeometry(7, 10.5, 16, 14), mat(C3.coat, { own: true })); coat.position.y = 16; body.add(coat);
  const hem = mesh(new T.TorusGeometry(10.3, 0.7, 6, 20), mat(C3.trim, { p: { metalness: 0.6, roughness: 0.35 } })); hem.rotation.x = Math.PI / 2; hem.position.y = 8.4; body.add(hem);
  const belt = mesh(new T.TorusGeometry(7.4, 0.6, 6, 18), mat(C3.trim, { p: { metalness: 0.6, roughness: 0.35 } })); belt.rotation.x = Math.PI / 2; belt.position.y = 20; body.add(belt);
  const head = new T.Group(); head.position.y = 34; body.add(head);
  head.add(mesh(new T.SphereGeometry(10.5, 20, 16), mat(C3.skin)));
  const hair = mesh(new T.SphereGeometry(11.4, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), mat(C3.hair, { p: { roughness: 0.7 } }));
  hair.rotation.z = 0.35; hair.position.x = -1.2; head.add(hair);
  for (let i = 0; i < 7; i++) {   // くせ毛のとげ
    const s = mesh(new T.ConeGeometry(3.2, 9, 6), mat(C3.hair, { p: { roughness: 0.7 } }));
    const a = i / 7 * Math.PI * 2; s.position.set(Math.cos(a) * 6 - 3, 8.5 + Math.sin(i * 2.1) * 1.5, Math.sin(a) * 6);
    s.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7 + 0.3); head.add(s);
  }
  for (const z of [-3.8, 3.8]) { const e = mesh(new T.SphereGeometry(1.5, 8, 6), mat(C3.dark), false); e.position.set(9.6, -0.5, z); e.scale.set(0.5, 1.3, 1); head.add(e); }
  // 腕と武器（右手）
  const arm = new T.Group(); arm.position.set(2, 22, 8.5); body.add(arm);
  const upper = mesh(new T.CapsuleGeometry(2.3, 7, 4, 8), mat(C3.coat)); upper.position.y = -4; arm.add(upper);
  const blade = new T.Group(); blade.position.set(2, -8, 0); arm.add(blade);
  const hilt = mesh(new T.CylinderGeometry(1, 1, 6, 6), mat(C3.dark)); hilt.rotation.z = Math.PI / 2; blade.add(hilt);
  const edge = new T.Mesh(new T.BoxGeometry(34, 1.6, 0.8), glow(C3.cyan)); edge.position.x = 20; blade.add(edge);
  const gun = new T.Group(); gun.position.set(4, -8, 0); arm.add(gun);
  gun.add(mesh(new T.BoxGeometry(12, 4, 3), mat(C3.white, { p: { metalness: 0.4, roughness: 0.3 } })));
  const muzzle = new T.Mesh(new T.CylinderGeometry(1.1, 1.1, 2, 8), glow(C3.gold)); muzzle.rotation.z = Math.PI / 2; muzzle.position.x = 7; gun.add(muzzle);
  const armL = mesh(new T.CapsuleGeometry(2.3, 7, 4, 8), mat(C3.coat)); armL.position.set(2, 18, -8.5); body.add(armL);
  g.scale.setScalar(1.25);   // ちびキャラなので、少し大きめに
  return Object.assign(g, { u: { body, legL, legR, arm, blade, gun, head, coat } });
}
// Blender のレオ（models/leo.glb）：骨（root / body / head / arm.R / arm.L / leg.R / leg.L）を回して動かす
// glb の正面は +Z（Blender の -Y）なので、ゲームの正面（+X）へ向ける。大きさは 50 倍（Blender の 1m ＝ ゲームの 50）
function makeLeoGltf() {
  const T = THREE, g = new T.Group(), model = window.LEO_GLTF.scene.clone(true);
  model.rotation.y = Math.PI / 2; model.scale.setScalar(50 * 1.25); g.add(model);
  model.traverse(o => { if (o.isMesh) { o.castShadow = true; o.material = o.material.clone(); if (o.material.emissive && o.material.emissive.getHex()) o.material.emissiveIntensity = 3; } });   // 刃の光は明るく（にじむように）
  const b = n => model.getObjectByName(n) || model.getObjectByName(n.replace('.', ''));
  const bones = {}; for (const n of ['root', 'body', 'head', 'arm.R', 'arm.L', 'leg.R', 'leg.L', 'hair.F', 'hair.B', 'hair.R', 'hair.L', 'hair.T', 'hair.A']) { const x = b(n); if (x) bones[n] = { o: x, q: x.quaternion.clone(), p: x.position.clone() }; }
  const coat = model.getObjectByName('Coat');
  return Object.assign(g, { gltf: true, u: { model, bones, blade: model.getObjectByName('Blade'), gun: model.getObjectByName('Gun'), coat, hs: { f: 0, vf: 0, l: 0, vl: 0, t: null } } });
}
// 骨を「いつもの向き」から、親の座標でまわす（ax：'x' 前後にふる、'y' 水平にまわす、'z' 横へひらく）
const _q = () => R3D._q || (R3D._q = new THREE.Quaternion()), _ax = { x: null, y: null, z: null };
function turn(bn, ax, a) {
  if (!bn) return;
  if (!_ax.x) { _ax.x = new THREE.Vector3(1, 0, 0); _ax.y = new THREE.Vector3(0, 1, 0); _ax.z = new THREE.Vector3(0, 0, 1); }
  bn.o.quaternion.copy(_q().setFromAxisAngle(_ax[ax], a)).multiply(bn.q);
}
// 2 つの向きにまわす（x：前後、z：横）
function turn2(bn, ax, a, bz) {
  if (!bn) return;
  turn(bn, ax, a);
  bn.o.quaternion.premultiply(_q().setFromAxisAngle(_ax.z, bz));
}
// 髪：動きに少し遅れてついてくる「ばね」。走ると後ろへなびき、止まるとふわっと戻る
const HAIR = { k: 70, damp: 7.5, speed: 200, flow: 0.42, side: 0.3, idle: 0.03, bounce: 0.05 };
function syncHair(u, p, mv) {
  const h = u.hs, B = u.bones, t = H.t;
  if (!B['hair.B'] && !B['hair.T']) return;
  const dt = h.t == null ? 0 : Math.min(0.05, Math.max(0, t - h.t)); h.t = t;
  const c = Math.cos(p.face), s = Math.sin(p.face);
  const fw = (p.vx * c + p.vy * s) / HAIR.speed, sd = (-p.vx * s + p.vy * c) / HAIR.speed;
  const tf = Math.max(-1, Math.min(1.3, fw + (p.dodge > 0 ? 0.6 : 0))), ts = Math.max(-1, Math.min(1, sd));
  h.vf += (HAIR.k * (tf - h.f) - HAIR.damp * h.vf) * dt; h.f += h.vf * dt;
  h.vl += (HAIR.k * (ts - h.l) - HAIR.damp * h.vl) * dt; h.l += h.vl * dt;
  const f = h.f * HAIR.flow + Math.sin(t * 1.7) * HAIR.idle + (mv ? Math.sin(t * 32) * HAIR.bounce : 0), l = h.l * HAIR.side;
  // 根もとより下にある束（前・後ろ・横）は「前へ傾ける」と毛先が後ろへ行く。上にある束（てっぺん・アホ毛）は逆
  turn2(B['hair.B'], 'x', f, l); turn2(B['hair.R'], 'x', f * 0.8, l); turn2(B['hair.L'], 'x', f * 0.8, l);
  turn2(B['hair.F'], 'x', f * 0.35, l * 0.5);
  turn2(B['hair.T'], 'x', -f * 0.5, -l * 0.6); turn2(B['hair.A'], 'x', -f * 1.4 + Math.sin(t * 3.1) * 0.08, -l * 1.4);
}
const POSE = { aimR: -1.75, aimL: -1.45 };
// 銃：はじめの姿勢での「体から見た向き」を覚えておき、構えたときはその向きに戻す（腕の角度に関係なく、銃口が前を向く）
function aimGun(o, u) {
  const T = THREE, g = u.gun;
  if (!u.gun0) {
    o.updateMatrixWorld(true);
    u.gun0 = g.quaternion.clone();
    const ow = o.getWorldQuaternion(new T.Quaternion()), gw = g.getWorldQuaternion(new T.Quaternion());
    u.gunRest = ow.invert().multiply(gw);
  }
  g.quaternion.copy(u.gun0);
  if (u.aimK < 0.01) return;
  o.updateMatrixWorld(true);
  const want = o.getWorldQuaternion(new T.Quaternion()).multiply(u.gunRest);
  const pw = g.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(want);
  g.quaternion.slerp(pw, u.aimK);
}   // 構えの腕の角度（x 軸。負で前へ上がる）
// 攻撃の動き：ブレードは「構え→振り抜き→止め（余韻）→戻り」、レーザーは撃つたびの反動
const ease = x => 1 - (1 - x) * (1 - x) * (1 - x);
function leoMotion(p, t, bl) {
  const m = { on: false, fwd: 0, lean: 0, twist: 0, armY: 0, raise: 0, legR: 0, legL: 0, kick: 0, spin: 0 };
  if (bl) {
    const M = MOT.blade, s = (t - p.swingAt) / (p.swingT || M.auto);
    if (s < 0 || s >= 1 || p.dodge > 0) return m;
    const d = p.swingDir || 1;
    // k：-1（振りかぶり）→ +1（振り抜き）→ 0（戻る）。env：踏み込みと前傾の強さ
    let k, env;
    if (s < M.strike) { const x = ease(s / M.strike); k = -1 + 2 * x; env = x; }
    else if (s < M.hold) { k = 1 + 0.08 * (s - M.strike) / (M.hold - M.strike); env = 1; }   // 振り抜いた形のまま、ほんの少し流れる
    else { const x = (s - M.hold) / (1 - M.hold), e2 = x * x * (3 - 2 * x); k = 1.08 * (1 - e2); env = 1 - e2; }
    m.on = true; m.armY = d * k * M.arm; m.twist = d * k * M.twist * 0.6 + d * 0.15 * env;
    m.raise = M.raise * env; m.fwd = M.lunge * env; m.lean = M.lean * env;
    m.legR = -0.35 * env; m.legL = 0.25 * env;   // 右足を前へ踏み出す
    // 段ごとの動き：強は大きく振りかぶって深く踏み込む、突きは腕をまっすぐ前へ、回転は体ごと一周、縦振りは頭上から振り下ろす
    const mo = p.swingMo || 'l';
    if (mo === 'h') { m.armY *= 1.2; m.twist *= 1.35; m.raise *= 1.5; m.fwd = 12 * env; m.lean *= 1.6; m.legR *= 1.4; }
    else if (mo === 't') { m.armY = d * 0.15 * k; m.twist = d * 0.2 * env; m.raise = 1.35 * env; m.fwd = 10 * env; m.lean = 0.2 * env; }
    else if (mo === 's') { m.spin = -d * 6.283 * Math.min(1, s / M.hold); m.armY = d * 1.5 * env; m.raise = 0.7 * env; m.fwd = 4 * env; }
    else if (mo === 'w') { const down = Math.max(0, k); m.armY = 0; m.twist = 0; m.raise = (2.6 - down * 1.4) * env; m.fwd = 9 * env; m.lean = (0.06 + down * 0.2) * env; }
  } else {
    const M = MOT.laser, kk = p.kickK || 1, k = Math.max(0, 1 - (t - p.lastAtk) / (M.kick * (kk > 1 ? 1.8 : 1)));
    if (p.aimT <= 0 || k <= 0) return m;
    const e = k * k;
    m.kick = M.arm * e * kk; m.fwd = -M.back * e * kk; m.lean = -M.lean * e * kk;   // 強い1発は、大きく跳ねる
  }
  return m;
}
function syncLeoGltf(o, p) {
  const u = o.u, B = u.bones, mv = Math.hypot(p.vx, p.vy) > 20, t = H.t;
  o.position.set(p.x, 0, p.y); o.rotation.y = -p.face;
  if (u.gun && !u.gun0) { u.aimK = 0; aimGun(o, u); }   // まだ骨をまわす前に、銃のもとの向きを覚える
  o.visible = !(p.inv > 0 && p.dodge <= 0 && Math.floor(t * 20) % 2);
  const step = mv ? Math.sin(t * 16) : 0;
  const bl = p.weapon === 'blade', m = leoMotion(p, t, bl);
  o.position.x += Math.cos(p.face) * m.fwd; o.position.z += Math.sin(p.face) * m.fwd;
  if (m.spin) o.rotation.y += m.spin;   // 回転斬り：体ごと一周   // 踏み込み・反動で、体ごと前後へ
  turn(B['leg.R'], 'x', step * 0.6 + m.legR); turn(B['leg.L'], 'x', -step * 0.6 + m.legL);
  const fwd = mv ? (p.vx * Math.cos(p.face) + p.vy * Math.sin(p.face)) / Math.hypot(p.vx, p.vy) : 0;   // 前へ進む向きなら 1、後ろへ下がるなら -1
  turn(B.body, 'x', (p.dodge > 0 ? 0.45 : mv ? 0.12 * Math.max(0, fwd) - 0.04 * Math.max(0, -fwd) : 0) + m.lean);   // 回避中・走っているときは前へ傾く（模型の正面は +Z）
  if (m.twist) B.body.o.quaternion.premultiply(_q().setFromAxisAngle(_ax.y, m.twist));   // 斬るときの体のひねり
  if (B.root) B.root.o.position.y = B.root.p.y + (mv ? Math.abs(Math.sin(t * 16)) * 0.028 : Math.sin(t * 2.4) * 0.008);
  turn(B.head, 'x', Math.sin(t * 1.3) * 0.04);
  if (u.blade) u.blade.visible = bl; if (u.gun) u.gun.visible = !bl;
  // レーザーの構え：右腕を前へまっすぐ上げ、左手を添える。撃つたびに少し跳ねる
  const aim = !bl && p.aimT > 0, kick = aim ? m.kick : 0;
  u.aimK = (u.aimK || 0) + ((aim ? 1 : 0) - (u.aimK || 0)) * 0.3;
  if (bl && m.on) { turn(B['arm.R'], 'y', m.armY); B['arm.R'].o.quaternion.premultiply(_q().setFromAxisAngle(_ax.x, -m.raise)); }
  else turn(B['arm.R'], 'x', (mv ? -step * 0.4 : 0) * (1 - u.aimK) + (POSE.aimR + kick) * u.aimK);
  turn(B['arm.L'], 'x', (mv ? step * 0.5 : 0) * (1 - u.aimK) + POSE.aimL * u.aimK);
  // 腕を上げても、銃口は水平のまま（敵へ向く）
  if (u.gun) aimGun(o, u);
  if (u.coat && u.coat.material.emissive) u.coat.material.emissive.setHex(p.lag > 0 ? 0x661020 : 0x000000);
  syncHair(u, p, mv);
}
function syncLeo(o, p) {
  const u = o.u, mv = Math.hypot(p.vx, p.vy) > 20, t = H.t;
  o.position.set(p.x, 0, p.y); o.rotation.y = -p.face;
  o.visible = !(p.inv > 0 && p.dodge <= 0 && Math.floor(t * 20) % 2);
  const step = mv ? Math.sin(t * 16) : 0;
  u.legL.position.x = step * 2.6; u.legR.position.x = -step * 2.6;
  u.body.position.y = mv ? Math.abs(Math.sin(t * 16)) * 1.4 : Math.sin(t * 2.4) * 0.4;
  u.body.rotation.z = p.dodge > 0 ? -0.45 : mv ? -0.12 : 0;   // 回避中・走っているときは前へ傾く
  const bl = p.weapon === 'blade'; u.blade.visible = bl; u.gun.visible = !bl;
  // 斬る：腕を横に振る
  if (bl && p.swing > 0) { const k = 1 - p.swing / 0.12; u.arm.rotation.set(0, (p.swingFace - p.face < 0 ? 1 : -1) * (1.4 - k * 2.8), -1.2); }
  else u.arm.rotation.set(0, 0, bl ? -0.55 : p.aimT > 0 ? -1.62 : -1.45);
  u.coat.material.emissive.setHex(p.lag > 0 ? 0x661020 : 0x000000);
}

// ---------- ドロイド：白い人型。赤いバイザー、黒い棒 ----------
function makeDroid() {
  const T = THREE, g = new T.Group(), body = new T.Group(); g.add(body);
  const W = mat(C3.white, { own: true, p: { roughness: 0.35, metalness: 0.15 } }), S = mat(C3.side, { p: { roughness: 0.4 } });
  const torso = mesh(new T.CapsuleGeometry(7.5, 13, 4, 10), W); torso.position.y = 44; torso.scale.set(0.8, 1, 1); body.add(torso);
  const pel = mesh(new T.BoxGeometry(9, 6, 13), S); pel.position.y = 31; body.add(pel);
  const head = mesh(new T.SphereGeometry(7.5, 16, 12), W); head.position.y = 64; head.scale.set(1, 1.25, 0.95); body.add(head);
  const visor = new T.Mesh(new T.BoxGeometry(2, 2.2, 9), glow(C3.red)); visor.position.set(6.6, 65, 0); body.add(visor);
  const legs = [limb(2.4, S), limb(2.4, S)], shins = [limb(2.1, W), limb(2.1, W)], arms = [limb(2, W), limb(2, W)], fores = [limb(1.8, S), limb(1.8, S)];
  for (const m of [...legs, ...shins, ...arms, ...fores]) body.add(m);
  const rod = mesh(new T.CylinderGeometry(1.4, 1.4, 52, 6), mat(C3.dark)); rod.geometry.translate(0, 26, 0); body.add(rod);
  return Object.assign(g, { u: { body, W, torso, head, visor, legs, shins, arms, fores, rod } });
}
function syncDroid(o, e) {
  const u = o.u, T = THREE, walk = e.st === 'walk' || e.st === 'recover', ph = (e.bob || 0) * 3.2;
  o.position.set(e.x, 0, e.y); o.rotation.y = -e.face;
  const V = (x, y, z) => new T.Vector3(x, y, z);   // ローカル：+X が前、Y が上、Z が横
  for (let i = 0; i < 2; i++) {
    const sd = i ? 1 : -1, sw = walk ? Math.sin(ph + i * Math.PI) * 7 : 0;
    const hip = V(0, 30, sd * 4), knee = V(sw * 0.6 + 2, 16, sd * 4.4), foot = V(sw, 1, sd * 4.6);
    setLimb(u.legs[i], hip, knee); setLimb(u.shins[i], knee, foot);
  }
  // 腕：右手に棒。振りかぶり（windup）で棒を上げ、打つ（strike）で前へ
  const st = e.st, up = st === 'windup' ? Math.min(1, 1 - e.t / (e.wt || 0.6)) : 0, hit = st === 'strike' ? 1 : 0, vt = e.atk === 'v';
  const shR = V(0, 50, 8), shL = V(0, 50, -8);
  // 縦斬り：棒を頭の上まで振り上げ、前へ振り下ろす。横薙ぎ：棒を体の横へ大きく引き、水平に払う
  const elR = vt ? V(2 + hit * 10, 44 + up * 18 - hit * 6, 9) : V(-2 - up * 6 + hit * 10, 42 + up * 2, 12 + up * 4 - hit * 14),
    hdR = vt ? V(6 + hit * 16, 38 + up * 34 - hit * 10, 8) : V(-4 - up * 10 + hit * 18, 40, 14 + up * 6 - hit * 22);
  const elL = V(1, 41, -10), hdL = V(walk ? Math.sin(ph) * 4 : 3, 33, -9);
  setLimb(u.arms[0], shR, elR); setLimb(u.fores[0], elR, hdR); setLimb(u.arms[1], shL, elL); setLimb(u.fores[1], elL, hdL);
  u.rod.position.copy(hdR);
  if (vt) u.rod.rotation.set(0, 0, hit ? -1.5 : up > 0 ? -0.25 + up * 0.9 : -0.55);   // 振り上げ → 前へ倒す
  else u.rod.rotation.set(up > 0 || hit ? -1.45 : 0, hit ? -0.9 : up * 0.9, up > 0 || hit ? -1.45 : -0.55);   // 横に寝かせて払う
  u.body.position.y = walk ? Math.abs(Math.sin(ph)) * 1.2 : 0;
  u.W.emissive.setHex(e.hurt > 0 ? 0xffffff : 0x000000); u.W.emissiveIntensity = e.hurt > 0 ? 0.6 : 0;
  spawnScale(o, e);
}
// ---------- ドローン：浮かぶ白い球。赤い目の輪、ぶら下がる脚 ----------
function makeDrone() {
  const T = THREE, g = new T.Group(), body = new T.Group(); g.add(body);
  const W = mat(C3.white, { own: true, p: { roughness: 0.3, metalness: 0.2 } });
  const ball = mesh(new T.SphereGeometry(13, 24, 18), W); body.add(ball);
  const band = mesh(new T.TorusGeometry(13.2, 1.6, 8, 32), mat(C3.dark)); band.rotation.y = Math.PI / 2; body.add(band);
  const ears = [-1, 1].map(s => { const m = mesh(new T.CylinderGeometry(3.4, 3.4, 3, 12), mat(C3.dark)); m.rotation.x = Math.PI / 2; m.position.z = s * 13.5; body.add(m); return m; });
  const eye = new T.Mesh(new T.SphereGeometry(4.2, 14, 10), glow(C3.red)); eye.position.x = 11.4; eye.scale.set(0.45, 1, 1); body.add(eye);
  const ring = new T.Mesh(new T.TorusGeometry(5.6, 0.7, 6, 20), glow(0xffffff)); ring.position.x = 12.4; ring.rotation.y = Math.PI / 2; body.add(ring);
  const legs = [0, 1, 2].map(() => { const l = limb(0.9, mat(C3.dark)); body.add(l); return l; });
  return Object.assign(g, { u: { body, W, legs, ears } });
}
function syncDrone(o, e) {
  const u = o.u, T = THREE, t = H.t + (e.bob || 0);
  o.position.set(e.x, 0, e.y); o.rotation.y = -e.face;
  u.body.position.y = 32 + Math.sin(t * 2.2) * 2.5;
  for (let i = 0; i < 3; i++) {
    const a = i / 3 * Math.PI * 2 + 0.5, sw = Math.sin(t * 3 + i) * 2;
    setLimb(u.legs[i], new T.Vector3(Math.cos(a) * 5, -10, Math.sin(a) * 5), new T.Vector3(Math.cos(a) * 9 + sw, -24, Math.sin(a) * 9));
  }
  u.body.rotation.z = e.st === 'charge' ? -0.18 : 0;
  u.W.emissive.setHex(e.hurt > 0 ? 0xffffff : 0x000000); u.W.emissiveIntensity = e.hurt > 0 ? 0.6 : 0;
  spawnScale(o, e);
}
// ---------- ボス：重装警備メカ。大きな胴、4本の脚、刃の腕 ----------
function makeBoss() {
  const T = THREE, g = new T.Group(), body = new T.Group(); g.add(body);
  const W = mat(C3.white, { own: true, p: { roughness: 0.35, metalness: 0.2 } }), S = mat(C3.side, { own: true });
  const hull = mesh(new T.SphereGeometry(30, 28, 20), W); hull.position.y = 56; hull.scale.set(1.15, 0.8, 1); body.add(hull);
  const skirt = mesh(new T.CylinderGeometry(26, 30, 10, 24), S); skirt.position.y = 38; body.add(skirt);
  const eye = new T.Mesh(new T.SphereGeometry(7, 16, 12), glow(C3.red)); eye.position.set(30, 60, 0); eye.scale.set(0.4, 1, 1); body.add(eye);
  const lid = mesh(new T.TorusGeometry(9, 1.4, 8, 24), mat(C3.dark)); lid.position.set(30.5, 60, 0); lid.rotation.y = Math.PI / 2; body.add(lid);
  const legs = [], shins = [], knees = [];
  for (let i = 0; i < 4; i++) { legs.push(limb(4, S)); shins.push(limb(3.4, W)); const k = new T.Mesh(new T.SphereGeometry(2.4, 8, 6), glow(C3.red)); knees.push(k); body.add(legs[i], shins[i], k); }
  const arms = [limb(4, S), limb(4, S)], blade = mesh(new T.BoxGeometry(70, 3, 7), mat(C3.dark, { p: { metalness: 0.6, roughness: 0.3 } }));
  blade.geometry.translate(35, 0, 0); body.add(arms[0], arms[1], blade);
  return Object.assign(g, { u: { body, W, S, legs, shins, knees, arms, blade, eye } });
}
function syncBoss(o, e) {
  const u = o.u, T = THREE, P2 = e.phase === 2, V = (x, y, z) => new T.Vector3(x, y, z);
  const jit = e.st === 'stun' ? Math.sin(H.t * 50) * 2 : 0;
  o.position.set(e.x + jit, 0, e.y); o.rotation.y = -e.face;
  const A = [0.8, -0.8, 2.3, -2.3];
  for (let i = 0; i < 4; i++) {
    const a = A[i], lift = e.st === 'walk' ? Math.max(0, Math.sin((e.bob || 0) * 3 + i * 1.6)) * 6 : 0;
    const hip = V(Math.cos(a) * 18, 30, Math.sin(a) * 18), knee = V(Math.cos(a) * 38, 40 + lift, Math.sin(a) * 38), foot = V(Math.cos(a) * 50, lift, Math.sin(a) * 50);
    setLimb(u.legs[i], hip, knee); setLimb(u.shins[i], knee, foot); u.knees[i].position.copy(knee);
  }
  const ba = e.st === 'sweep' ? 1.7 : e.st === 'sweepHit' ? -1.3 : 0.5;
  const sh = V(Math.cos(1.2) * 26, 54, Math.sin(1.2) * 26), hand = V(Math.cos(ba) * 46, 46, Math.sin(ba) * 46);
  setLimb(u.arms[0], sh, hand); u.blade.position.copy(hand); u.blade.rotation.set(0, -ba, 0);
  setLimb(u.arms[1], V(Math.cos(-1.2) * 26, 54, Math.sin(-1.2) * 26), V(Math.cos(-0.7) * 40, 44, Math.sin(-0.7) * 40));
  u.S.color.setHex(P2 ? 0x4a505e : C3.side);
  u.W.emissive.setHex(e.hurt > 0 ? 0xffffff : 0x000000); u.W.emissiveIntensity = e.hurt > 0 ? 0.5 : 0;
}
function spawnScale(o, e) { const k = e.spawnT > 0 ? Math.max(0.05, 1 - e.spawnT / 0.5) : 1; o.scale.setScalar(k); }

// ---------- 毎フレーム：カメラを 2D と同じ計算に合わせ、レオと敵を動かして描く ----------
// 重いときは自動で軽くする：2秒の平均が 24ms を超えたら、1 段ずつ軽くする
// ①光のにじみ（ブルーム）と色調を止める ②解像度を下げる ③床の映りこみを止める ④影を止める
function r3dPerf() {
  const now = performance.now(), dt = R3D.last ? now - R3D.last : 16; R3D.last = now;
  if (dt > 200) return;
  R3D.acc = (R3D.acc || 0) + dt; R3D.n = (R3D.n || 0) + 1;
  if (R3D.acc < 2000) return;
  const avg = R3D.acc / R3D.n; R3D.acc = 0; R3D.n = 0;
  if (avg <= 24 || (R3D.low || 0) >= 4) return;
  R3D.low = (R3D.low || 0) + 1;
  if (R3D.low === 1) R3D.fx.post = false;
  else if (R3D.low === 2) { R3D.rd.setPixelRatio(1); R3D.rd.setSize(OW, OH, false); }
  else if (R3D.low === 3) R3D.fx.refl = false;
  else { R3D.rd.shadowMap.enabled = false; R3D.sc.traverse(o => { if (o.material) [].concat(o.material).forEach(m => m.needsUpdate = true); }); }
}
function r3dRender(sx, sy) {
  const { T, rd, sc, cam, sun } = R3D;
  r3dPerf();
  // カメラ：P3 と同じ。レオのうしろ上（距離 D・見下ろす角度）から、画面の上から 60% の位置にレオが映るように
  const fullH = OH * CAM_SCREEN_Y * 2, fov = 2 * Math.atan((fullH / 2) / CAM.F) * 180 / Math.PI;
  cam.fov = fov; cam.aspect = OW / fullH;
  cam.setViewOffset(OW, fullH, -sx, -sy, OW, OH);
  cam.position.set(CAM.x, CAM.D * CAM.sin, CAM.y + CAM.D * CAM.cos);
  cam.lookAt(CAM.x, 0, CAM.y); cam.updateProjectionMatrix();
  sun.position.set(CAM.x + 200, 900, CAM.y - 260); sun.target.position.set(CAM.x, 0, CAM.y - 120); sun.target.updateMatrixWorld();
  R3D.rim.position.set(CAM.x - 120, 260, CAM.y - 900); R3D.rim.target.position.set(CAM.x, 30, CAM.y); R3D.rim.target.updateMatrixWorld();
  // 動くもの
  const seen = new Set(), p = H.pl;
  const want = (key, make, sync, o) => {
    let m = R3D.objs.get(key);
    if (!m) { m = make(); sc.add(m); R3D.objs.set(key, m); }
    sync(m, o); seen.add(key);
  };
  if (!p.dead) {   // Blender のモデルが読みこめていれば、そちらを使う（読みこみ前に作った簡単な形は、作りなおす）
    const G = !!window.LEO_GLTF, m = R3D.objs.get(p); if (m && !!m.gltf !== G) { sc.remove(m); R3D.objs.delete(p); }
    want(p, G ? makeLeoGltf : makeLeo, G ? syncLeoGltf : syncLeo, p);
  }
  for (const e of H.enemies) want(e, e.kind === 'boss' ? makeBoss : e.kind === 'drone' ? makeDrone : makeDroid, e.kind === 'boss' ? syncBoss : e.kind === 'drone' ? syncDrone : syncDroid, e);
  for (const [k, m] of R3D.objs) if (!seen.has(k)) { sc.remove(m); R3D.objs.delete(k); }
  // 2D キャンバスの演出（切断の揺れ・色）をそろえる
  R3D.cv.style.transform = ocv.style.transform; R3D.cv.style.transition = ocv.style.transition; R3D.cv.style.filter = ocv.style.filter;
  r3dDraw();
}
// 3D のときに 2D の上に描く、目の光（以前は絵の中で描いていた）
function r3dEyes(c) {
  for (const e of H.enemies) {
    if (!(e.eyeF > 0)) continue;
    const fx = Math.cos(e.face), fy = Math.sin(e.face);
    const z = e.kind === 'boss' ? 60 : e.kind === 'drone' ? 32 : 65, d = e.kind === 'boss' ? 30 : e.kind === 'drone' ? 12 : 7;
    const q = P3(e.x + fx * d, e.y + fy * d, z);
    eyeGlint(c, q.x, q.y, q.s * (e.kind === 'boss' ? 1.6 : 1), e);
  }
}
