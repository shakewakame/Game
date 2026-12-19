// ステージごとの背景（3D）：床の絵・まわりの建物・小物・光と霧の色・空から降るもの
// 遊ぶ場所（ARENA）の中には、床の模様だけを描く（当たり判定は変えない）。立体の小物は、壁の上か外側に置く
// 雰囲気：静寂・孤独・儚さ・美しさ。人のいない街、雨のあと、白い陶器のような建物
'use strict';
// sky：空（背景）と霧の色、fog：霧の始まりと終わり、hemi：空と地面からの光、sun：主光、rim：奥からの縁の光、exp：明るさ
// fall：降るもの（rain 雨 / petal 花びら / dust 光の粒 / none）、lamp：街灯の色、win：窓の明かりの量
const STAGE3 = {
  avenue: { name: '大通り', sky: 0xcfd8e4, fog: [700, 2300], hemi: [0xe2ebff, 0x6f7888, 1.2], sun: [0xfff0dc, 1.9], rim: [0xa8ccff, 1.0], exp: 1.0,
    refl: 0x5d6676, look: [214, 222, 232], fall: 'drip', lamp: 0xfff1d6, win: 0.12, floor: 'avenue', bld: 0xe9edf3, bld2: 0xc3cad6 },
  plaza: { name: '広場', sky: 0xe6dccf, fog: [760, 2400], hemi: [0xfff1de, 0x86807a, 1.25], sun: [0xffe2bf, 2.1], rim: [0xffd9b8, 0.8], exp: 1.02,
    refl: 0x7b7068, look: [232, 222, 210], fall: 'petal', lamp: 0xffe6c2, win: 0.05, floor: 'plaza', bld: 0xf1ece4, bld2: 0xd2c8bb },
  alley: { name: '裏通り', sky: 0x464e62, fog: [480, 1700], hemi: [0x9aabd0, 0x343844, 1.35], sun: [0xc4d0ff, 1.05], rim: [0xa8bcff, 1.4], exp: 1.22,
    refl: 0x262b38, look: [52, 59, 76], fall: 'dust', lamp: 0xffc98a, win: 0.2, floor: 'alley', bld: 0x7d8494, bld2: 0x555c6b },
  cross: { name: '交差点', sky: 0x8c98ad, fog: [560, 1900], hemi: [0xb9c7e6, 0x434a58, 1.05], sun: [0xdfe6ff, 1.25], rim: [0xa8c4ff, 1.2], exp: 1.02,
    refl: 0x3a4152, look: [140, 152, 173], fall: 'rain', lamp: 0xe8f0ff, win: 0.3, floor: 'cross', bld: 0xd5dae3, bld2: 0x9aa3b3 },
  night: { name: '夜の交差点', sky: 0x1d2230, fog: [380, 1400], hemi: [0x6f7fa6, 0x16181f, 0.85], sun: [0xaabaff, 0.6], rim: [0xff8a96, 1.2], exp: 1.12,
    refl: 0x161a24, look: [29, 34, 48], fall: 'rain', lamp: 0xffd2a0, win: 0.5, floor: 'cross', bld: 0x6c7384, bld2: 0x444a58, siren: true },
};
const STAGE3_OF = { '1-1': 'avenue', '1-2': 'plaza', '1-3': 'alley', '1-4': 'cross', '1-5': 'night', survivor: 'plaza' };
function stage3Key() { const k = (typeof H !== 'undefined' && H && H.look) || 'survivor'; return STAGE3[STAGE3_OF[k]] ? STAGE3_OF[k] : 'plaza'; }

// ---------- 小さな道具 ----------
function s3rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }
function s3canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function s3tex(c, rep) { const T = THREE, t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = R3D.rd.capabilities.getMaxAnisotropy(); if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rep[0], rep[1]); } return t; }
// ざらつき：小さな明暗の点を散らす（床が CG っぽく平らに見えないように）
function s3grain(g, w, h, n, a, rnd, light = 0.5) {
  for (let i = 0; i < n; i++) { const v = rnd() < light ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${a * rnd()})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 2, 1 + rnd() * 2); }
}
// しみ：大きくぼんやりした明暗（汚れ、雨の跡）
function s3stain(g, w, h, n, col, a, rnd, R = 60) {
  for (let i = 0; i < n; i++) { const x = rnd() * w, y = rnd() * h, r = R * (0.4 + rnd()); const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(${col},${a})`); gr.addColorStop(1, `rgba(${col},0)`); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
}
// 落ち葉・花びら：床に小さく散らす
function s3leaves(g, n, cols, rnd, k, area) {
  for (let i = 0; i < n; i++) {
    const x = (area ? area[0] + rnd() * area[2] : rnd() * ARENA.w) * k, y = (area ? area[1] + rnd() * area[3] : rnd() * ARENA.h) * k;
    g.save(); g.translate(x, y); g.rotate(rnd() * 6.28); g.fillStyle = cols[(rnd() * cols.length) | 0]; g.globalAlpha = 0.55 + rnd() * 0.4;
    g.beginPath(); g.ellipse(0, 0, 3.2 * k * 2, 1.6 * k * 2, 0, 0, 6.28); g.fill(); g.restore();
  }
  g.globalAlpha = 1;
}
// 道路：アスファルト（暗い灰、細かな粒、補修の跡）
function s3asphalt(g, x, y, w, h, k, rnd, base = '#5a606b') {
  g.fillStyle = base; g.fillRect(x * k, y * k, w * k, h * k);
  g.save(); g.beginPath(); g.rect(x * k, y * k, w * k, h * k); g.clip();
  s3stain(g, (x + w) * k, (y + h) * k, 40, '20,24,32', 0.18, rnd, 90 * k);
  s3stain(g, (x + w) * k, (y + h) * k, 25, '150,158,170', 0.06, rnd, 70 * k);
  for (let i = 0; i < 6; i++) { g.fillStyle = 'rgba(30,34,42,.18)'; g.fillRect((x + rnd() * w) * k, (y + rnd() * h) * k, (40 + rnd() * 120) * k, (30 + rnd() * 80) * k); }   // 補修のつぎはぎ
  g.restore();
}
function s3dash(g, x1, y1, x2, y2, k, dash, gap, w, col) { g.strokeStyle = col; g.lineWidth = w * k; g.setLineDash([dash * k, gap * k]); g.beginPath(); g.moveTo(x1 * k, y1 * k); g.lineTo(x2 * k, y2 * k); g.stroke(); g.setLineDash([]); }
// 横断歩道：白い太い帯。少しかすれている
function s3zebra(g, x, y, w, h, k, rnd, vert) {
  const n = Math.floor((vert ? w : h) / 44);
  for (let i = 0; i < n; i++) {
    g.fillStyle = `rgba(236,238,242,${0.72 + rnd() * 0.2})`;
    if (vert) g.fillRect((x + i * 44 + 8) * k, y * k, 26 * k, h * k); else g.fillRect(x * k, (y + i * 44 + 8) * k, w * k, 26 * k);
  }
  g.save(); g.globalCompositeOperation = 'destination-out'; s3grain(g, (x + w) * k, (y + h) * k, 0, 0, rnd); g.restore();
}
// 歩道：明るい石の板。目地と、ところどころ色の違う板
function s3pave(g, x, y, w, h, k, rnd, size, base, line) {
  g.fillStyle = base; g.fillRect(x * k, y * k, w * k, h * k);
  for (let yy = y; yy < y + h; yy += size) for (let xx = x; xx < x + w; xx += size) {
    const v = rnd(); if (v < 0.25) { g.fillStyle = `rgba(${v < 0.12 ? '255,255,255' : '40,46,58'},${0.05 + rnd() * 0.06})`; g.fillRect(xx * k, yy * k, size * k, size * k); }
  }
  g.strokeStyle = line; g.lineWidth = 1;
  for (let xx = x; xx <= x + w; xx += size) { g.beginPath(); g.moveTo(xx * k, y * k); g.lineTo(xx * k, (y + h) * k); g.stroke(); }
  for (let yy = y; yy <= y + h; yy += size) { g.beginPath(); g.moveTo(x * k, yy * k); g.lineTo((x + w) * k, yy * k); g.stroke(); }
}
function s3manhole(g, x, y, k) {
  g.strokeStyle = 'rgba(30,34,42,.55)'; g.lineWidth = 2; g.beginPath(); g.arc(x * k, y * k, 26 * k, 0, 6.28); g.stroke();
  g.fillStyle = 'rgba(60,66,78,.5)'; g.beginPath(); g.arc(x * k, y * k, 24 * k, 0, 6.28); g.fill();
  g.strokeStyle = 'rgba(150,158,172,.3)'; g.lineWidth = 1; for (let r = 6; r < 24; r += 6) { g.beginPath(); g.arc(x * k, y * k, r * k, 0, 6.28); g.stroke(); }
}

// ---------- 床の絵 ----------
const FLOOR3 = {
  avenue(g, k, rnd) {
    const R0 = 360, R1 = 1040;   // 車道（まんなか、縦にのびる）
    s3pave(g, 0, 0, R0, ARENA.h, k, rnd, 60, '#c9cfd8', 'rgba(80,90,110,.16)');
    s3pave(g, R1, 0, ARENA.w - R1, ARENA.h, k, rnd, 60, '#c9cfd8', 'rgba(80,90,110,.16)');
    s3asphalt(g, R0, 0, R1 - R0, ARENA.h, k, rnd);
    g.fillStyle = 'rgba(235,238,243,.9)'; g.fillRect((R0 - 10) * k, 0, 10 * k, ARENA.h * k); g.fillRect(R1 * k, 0, 10 * k, ARENA.h * k);   // 縁石
    g.fillStyle = 'rgba(40,46,58,.35)'; g.fillRect(R0 * k, 0, 3 * k, ARENA.h * k); g.fillRect((R1 - 3) * k, 0, 3 * k, ARENA.h * k);
    s3dash(g, 700 - 5, 0, 700 - 5, ARENA.h, k, 1, 0, 3, 'rgba(232,196,96,.75)'); s3dash(g, 700 + 5, 0, 700 + 5, ARENA.h, k, 1, 0, 3, 'rgba(232,196,96,.75)');   // まんなかの黄色い二重線
    for (const x of [530, 870]) s3dash(g, x, 0, x, ARENA.h, k, 70, 90, 4, 'rgba(236,238,242,.7)');
    for (const y of [420, 1640]) { s3zebra(g, R0, y, R1 - R0, 150, k, rnd, true); g.fillStyle = 'rgba(236,238,242,.75)'; g.fillRect(R0 * k, (y - 40) * k, (R1 - R0) * k, 6 * k); g.fillRect(R0 * k, (y + 190) * k, (R1 - R0) * k, 6 * k); }
    for (const [x, y] of [[620, 980], [790, 1320], [450, 1900], [960, 220]]) s3manhole(g, x, y, k);
    for (let y = 160; y < ARENA.h; y += 400) { for (const x of [150, 1250]) { g.fillStyle = 'rgba(120,108,92,.5)'; g.fillRect((x - 30) * k, (y - 30) * k, 60 * k, 60 * k); g.strokeStyle = 'rgba(60,54,46,.5)'; g.strokeRect((x - 30) * k, (y - 30) * k, 60 * k, 60 * k); } }   // 街路樹の根もと
    s3leaves(g, 140, ['#b49a6a', '#c9b07a', '#9c8a62', '#d8c79a'], rnd, k, [0, 0, R0, ARENA.h]); s3leaves(g, 140, ['#b49a6a', '#c9b07a', '#9c8a62'], rnd, k, [R1, 0, ARENA.w - R1, ARENA.h]);
    s3leaves(g, 50, ['#b49a6a', '#9c8a62'], rnd, k, [R0, 0, R1 - R0, ARENA.h]);
    s3grain(g, ARENA.w * k, ARENA.h * k, 9000, 0.09, rnd);
  },
  plaza(g, k, rnd) {
    s3pave(g, 0, 0, ARENA.w, ARENA.h, k, rnd, 120, '#e3ddd3', 'rgba(110,96,80,.16)');
    const cx = 700 * k, cy = 1100 * k;
    // まんなかの円い模様：同心円と放射線。古い石だたみの、すり減った白と灰
    for (let i = 9; i >= 1; i--) { g.fillStyle = i % 2 ? 'rgba(206,197,184,.55)' : 'rgba(240,236,229,.6)'; g.beginPath(); g.arc(cx, cy, i * 60 * k, 0, 6.28); g.fill(); }
    g.strokeStyle = 'rgba(120,104,86,.25)'; g.lineWidth = 1;
    for (let i = 1; i <= 9; i++) { g.beginPath(); g.arc(cx, cy, i * 60 * k, 0, 6.28); g.stroke(); }
    for (let a = 0; a < 32; a++) { const t = a / 32 * 6.28; g.beginPath(); g.moveTo(cx + Math.cos(t) * 60 * k, cy + Math.sin(t) * 60 * k); g.lineTo(cx + Math.cos(t) * 540 * k, cy + Math.sin(t) * 540 * k); g.stroke(); }
    // 星の印（約束の印）：まんなかに、細い金の線で
    g.strokeStyle = 'rgba(184,150,86,.7)'; g.lineWidth = 2 * k * 2; g.beginPath();
    for (let i = 0; i < 6; i++) { const t = -Math.PI / 2 + i * Math.PI * 4 / 5, r = 48 * k; i ? g.lineTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r) : g.moveTo(cx + Math.cos(t) * r, cy + Math.sin(t) * r); }
    g.stroke();
    // 外へ向かう道（縦の帯）
    for (const x of [180, 1220]) { g.fillStyle = 'rgba(196,186,170,.45)'; g.fillRect((x - 50) * k, 0, 100 * k, ARENA.h * k); }
    s3stain(g, ARENA.w * k, ARENA.h * k, 50, '120,100,80', 0.07, rnd, 120 * k);
    s3leaves(g, 260, ['#f2d4d9', '#f7e6e8', '#e8c3ca', '#fff4f4'], rnd, k);   // 花びら
    s3grain(g, ARENA.w * k, ARENA.h * k, 9000, 0.08, rnd);
  },
  alley(g, k, rnd) {
    // 石だたみ：小さな四角い石を、ずらして並べる。暗く、濡れている
    g.fillStyle = '#4d5260'; g.fillRect(0, 0, ARENA.w * k, ARENA.h * k);
    const S = 34;
    for (let y = 0, r = 0; y < ARENA.h; y += S, r++) for (let x = (r % 2) * S / 2 - S; x < ARENA.w; x += S) {
      const v = 82 + rnd() * 30; g.fillStyle = `rgb(${v},${v + 4},${v + 14})`; g.fillRect((x + 2) * k, (y + 2) * k, (S - 4) * k, (S - 4) * k);
    }
    s3stain(g, ARENA.w * k, ARENA.h * k, 60, '10,12,18', 0.2, rnd, 140 * k);
    // 側溝：両側に、細い金属のふた
    for (const x of [90, 1310]) { g.fillStyle = 'rgba(24,26,32,.8)'; g.fillRect((x - 14) * k, 0, 28 * k, ARENA.h * k); g.strokeStyle = 'rgba(140,148,164,.35)'; for (let y = 0; y < ARENA.h; y += 12) { g.beginPath(); g.moveTo((x - 12) * k, y * k); g.lineTo((x + 12) * k, y * k); g.stroke(); } }
    // 街灯の下：あたたかい光の輪（床に落ちた明かり）
    for (let y = 200; y < ARENA.h; y += 360) { const x = y % 720 < 360 ? 200 : 1200, gr = g.createRadialGradient(x * k, y * k, 0, x * k, y * k, 220 * k); gr.addColorStop(0, 'rgba(255,196,130,.35)'); gr.addColorStop(1, 'rgba(255,196,130,0)'); g.fillStyle = gr; g.fillRect((x - 220) * k, (y - 220) * k, 440 * k, 440 * k); }
    s3leaves(g, 80, ['#6e6a5c', '#585448', '#807a68'], rnd, k);   // 濡れた紙くずと落ち葉
    s3grain(g, ARENA.w * k, ARENA.h * k, 12000, 0.1, rnd, 0.35);
  },
  cross(g, k, rnd) {
    const cx = 700, cy = 1100, half = 300;   // 交差点：縦と横の車道が、まんなかで交わる
    s3pave(g, 0, 0, ARENA.w, ARENA.h, k, rnd, 60, '#b9c0cb', 'rgba(60,70,90,.18)');
    s3asphalt(g, cx - half, 0, half * 2, ARENA.h, k, rnd, '#50565f'); s3asphalt(g, 0, cy - half, ARENA.w, half * 2, k, rnd, '#50565f');
    g.fillStyle = 'rgba(225,229,236,.85)';
    for (const [x, y, w, h] of [[cx - half - 10, 0, 10, cy - half], [cx + half, 0, 10, cy - half], [cx - half - 10, cy + half, 10, ARENA.h], [cx + half, cy + half, 10, ARENA.h], [0, cy - half - 10, cx - half, 10], [0, cy + half, cx - half, 10], [cx + half, cy - half - 10, ARENA.w, 10], [cx + half, cy + half, ARENA.w, 10]]) g.fillRect(x * k, y * k, w * k, h * k);
    // 横断歩道（4つ）と停止線
    s3zebra(g, cx - half, cy - half - 170, half * 2, 140, k, rnd, true); s3zebra(g, cx - half, cy + half + 30, half * 2, 140, k, rnd, true);
    s3zebra(g, cx - half - 170, cy - half, 140, half * 2, k, rnd, false); s3zebra(g, cx + half + 30, cy - half, 140, half * 2, k, rnd, false);
    g.fillStyle = 'rgba(236,238,242,.75)';
    g.fillRect((cx - half) * k, (cy - half - 220) * k, half * k, 8 * k); g.fillRect(cx * k, (cy + half + 210) * k, half * k, 8 * k);
    g.fillRect((cx - half - 220) * k, cy * k, 8 * k, half * k); g.fillRect((cx + half + 210) * k, (cy - half) * k, 8 * k, half * k);
    for (const y of [[0, cy - half - 240], [cy + half + 240, ARENA.h]]) s3dash(g, cx, y[0], cx, y[1], k, 70, 80, 4, 'rgba(236,238,242,.65)');
    for (const x of [[0, cx - half - 240], [cx + half + 240, ARENA.w]]) s3dash(g, x[0], cy, x[1], cy, k, 70, 80, 4, 'rgba(236,238,242,.65)');
    // まんなかの菱形の印（右折の目印）と、タイヤの跡
    g.strokeStyle = 'rgba(232,196,96,.55)'; g.lineWidth = 3 * k * 2; g.beginPath(); g.moveTo(cx * k, (cy - 90) * k); g.lineTo((cx + 90) * k, cy * k); g.lineTo(cx * k, (cy + 90) * k); g.lineTo((cx - 90) * k, cy * k); g.closePath(); g.stroke();
    g.strokeStyle = 'rgba(20,22,28,.12)'; g.lineWidth = 12 * k; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((cx - half) * k, (cy + half) * k, (200 + i * 40) * k, -Math.PI / 2, 0); g.stroke(); }
    for (const [x, y] of [[cx + 160, cy - 520], [cx - 520, cy + 150], [cx + 600, cy + 140]]) s3manhole(g, x, y, k);
    s3grain(g, ARENA.w * k, ARENA.h * k, 10000, 0.09, rnd);
  },
};

// 窓の並んだ壁の絵：明かりのついた窓は、別の絵（emissiveMap）にも描いて光らせる
function s3facade(S, cols, rows, lit, seed) {
  const rnd = s3rnd(seed), W = cols * 32, Hh = rows * 40;
  const [c, g] = s3canvas(W, Hh), [ce, ge] = s3canvas(W, Hh);
  const b = new THREE.Color(S.bld); g.fillStyle = '#' + b.getHexString(); g.fillRect(0, 0, W, Hh);
  ge.fillStyle = '#000'; ge.fillRect(0, 0, W, Hh);
  s3stain(g, W, Hh, 14, '60,66,80', 0.08, rnd, 50);
  for (let r = 0; r < rows; r++) {
    g.fillStyle = 'rgba(40,46,60,.12)'; g.fillRect(0, r * 40 + 36, W, 2);   // 階ごとの線
    for (let i = 0; i < cols; i++) {
      const x = i * 32 + 7, y = r * 40 + 9, on = rnd() < lit;
      g.fillStyle = on ? '#f6e2bd' : rnd() < 0.5 ? '#5d6678' : '#6f798c'; g.fillRect(x, y, 18, 22);
      g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(x, y, 18, 3);
      if (on) { ge.fillStyle = rnd() < 0.3 ? '#bcd8ff' : '#ffd9a0'; ge.fillRect(x, y, 18, 22); }
    }
  }
  return { map: s3tex(c), em: s3tex(ce) };
}

// ---------- 組み立て ----------
function r3dStage(key) {
  const T = THREE, S = STAGE3[key], sc = R3D.sc, rd = R3D.rd;
  if (R3D.set) { sc.remove(R3D.set); R3D.set.traverse(o => { if (o.geometry) o.geometry.dispose(); [].concat(o.material || []).forEach(m => { if (m.map) m.map.dispose(); if (m.emissiveMap) m.emissiveMap.dispose(); m.dispose && m.dispose(); }); }); }
  const G = R3D.set = new T.Group(); sc.add(G); R3D.stageKey = key; R3D.stage = S;
  const rnd = s3rnd(key.length * 977 + 13);
  // 光と空
  sc.background = new T.Color(S.sky); sc.fog.color.setHex(S.sky); sc.fog.near = S.fog[0]; sc.fog.far = S.fog[1];
  if (!R3D.hemi) sc.traverse(o => { if (o.isHemisphereLight) R3D.hemi = o; });
  if (R3D.hemi) { R3D.hemi.color.setHex(S.hemi[0]); R3D.hemi.groundColor.setHex(S.hemi[1]); R3D.hemi.intensity = S.hemi[2]; }
  R3D.sun.color.setHex(S.sun[0]); R3D.sun.intensity = S.sun[1]; R3D.rim.color.setHex(S.rim[0]); R3D.rim.intensity = S.rim[1];
  rd.toneMappingExposure = S.exp; if (R3D.rf) R3D.rf.sky.setHex(S.refl);
  if (typeof LOOK !== 'undefined') LOOK.fogCol = S.look;
  // 床
  const k = 0.5, [tc, g] = s3canvas(ARENA.w * k, ARENA.h * k);
  FLOOR3[S.floor](g, k, rnd);
  const fm = new T.MeshStandardMaterial({ map: s3tex(tc), roughness: key === 'alley' || S.siren ? 0.22 : 0.32, metalness: 0.05 });
  wetFloor(fm);
  const floor = new T.Mesh(new T.PlaneGeometry(ARENA.w, ARENA.h), fm);
  floor.rotation.x = -Math.PI / 2; floor.position.set(ARENA.w / 2, 0, ARENA.h / 2); floor.receiveShadow = true; G.add(floor); R3D.floor = floor;
  const outC = new T.Color(S.floor === 'plaza' ? 0xd8d0c4 : S.floor === 'alley' ? 0x3a3e48 : 0xa9b0bc).lerp(new T.Color(S.sky), 0.3);
  const out = new T.Mesh(new T.PlaneGeometry(9000, 9000), new T.MeshStandardMaterial({ color: outC, roughness: 0.9 }));
  out.rotation.x = -Math.PI / 2; out.position.set(ARENA.w / 2, -0.5, ARENA.h / 2); out.receiveShadow = true; G.add(out); R3D.outer = out;
  // 境目：ステージごとの低い縁（遊ぶ場所の端）
  const edgeH = key === 'alley' ? 0 : 18, th = 12;
  if (edgeH) {
    const em = mat(S.bld2, { own: true, p: { roughness: 0.5 } });
    for (const [x, z, w, d] of [[ARENA.w / 2, -th / 2, ARENA.w + th * 2, th], [-th / 2, ARENA.h / 2, th, ARENA.h], [ARENA.w + th / 2, ARENA.h / 2, th, ARENA.h]]) {
      const m = mesh(new T.BoxGeometry(w, edgeH, d), em); m.position.set(x, edgeH / 2, z); m.receiveShadow = true; G.add(m);
      const l = new T.Mesh(new T.BoxGeometry(w + 0.5, 0.8, d + 0.5), S.siren ? glow(0xff3c50) : new T.MeshBasicMaterial({ color: 0x9fb8cc, fog: true })); l.position.set(x, edgeH + 0.6, z); G.add(l);
    }
  }
  // 建物：まわりを囲む。奥と左右に、高さの違う箱を並べる（窓の明かりは少しにじむ）
  const bldg = (x, z, w, d, h, seed) => {
    const f = s3facade(S, Math.max(2, Math.round(w / 32)), Math.max(2, Math.round(h / 40)), S.win, seed);
    const fd = s3facade(S, Math.max(2, Math.round(d / 32)), Math.max(2, Math.round(h / 40)), S.win, seed + 7);
    const side = (t) => new T.MeshStandardMaterial({ map: t.map, emissiveMap: t.em, emissive: 0xffffff, emissiveIntensity: S.win > 0.2 ? 0.9 : 0.6, roughness: 0.6 });
    const top = new T.MeshStandardMaterial({ color: S.bld2, roughness: 0.8 });
    const m = mesh(new T.BoxGeometry(w, h, d), [side(fd), side(fd), top, top, side(f), side(f)]); m.position.set(x, h / 2, z); G.add(m);
    if (rnd() < 0.6) { const r = mesh(new T.BoxGeometry(w * 0.3, 14, d * 0.3), top); r.position.set(x + (rnd() - 0.5) * w * 0.4, h + 7, z); G.add(r); }   // 屋上の機械室
    return m;
  };
  if (key === 'alley') {
    // 裏通り：両側に近い壁（建物の裏）。配管・室外機・吊りランプ・自販機
    for (let z = -60, i = 0; z < ARENA.h + 200; i++) { const d = 180 + rnd() * 140, h = 220 + rnd() * 200; bldg(-80, z + d / 2, 160, d, h, 31 + i); bldg(ARENA.w + 80, z + d / 2, 160, d, h * (0.8 + rnd() * 0.4), 71 + i); z += d + 6; }
    for (let i = 0; i < 6; i++) { const x = 60 + i * 260; bldg(x + 120, -140, 250, 160, 260 + rnd() * 240, 101 + i); }
    const pipeM = mat(0x6d7382, { own: true, p: { metalness: 0.6, roughness: 0.4 } });
    for (const sx of [0, ARENA.w]) for (let z = 80; z < ARENA.h; z += 300 + rnd() * 200) {
      const p = mesh(new T.CylinderGeometry(3, 3, 200, 8), pipeM); p.position.set(sx + (sx ? 4 : -4), 100, z); G.add(p);
      const ac = mesh(new T.BoxGeometry(14, 22, 30), mat(0x9aa1ae, { own: true })); ac.position.set(sx + (sx ? 8 : -8), 60 + rnd() * 80, z + 60); G.add(ac);
    }
    for (let z = 200; z < ARENA.h; z += 360) {   // 吊りランプ：壁から張った線の先に、あたたかい光
      const x = z % 720 < 360 ? 200 : 1200, wallX = x < 700 ? 0 : ARENA.w;
      const wire = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, Math.abs(x - wallX), 4), mat(0x222630)); wire.rotation.z = Math.PI / 2; wire.position.set((x + wallX) / 2, 150, z); G.add(wire);
      const shade = mesh(new T.ConeGeometry(9, 8, 12, 1, true), mat(0x2a2e38, { p: { side: T.DoubleSide } })); shade.position.set(x, 140, z); G.add(shade);
      const bulb = new T.Mesh(new T.SphereGeometry(3.4, 10, 8), glow(S.lamp)); bulb.position.set(x, 136, z); G.add(bulb);
      if ((z / 360 | 0) % 2 === 0) { const pl = new T.PointLight(S.lamp, 30000, 460, 2); pl.position.set(x, 128, z); G.add(pl); }   // 本物の光は1つおき（スマホで重くならないように）
    }
    for (const [x, z] of [[18, 640], [ARENA.w - 18, 1500]]) {   // 自販機：青白く光る箱
      const vm = mesh(new T.BoxGeometry(22, 60, 34), mat(0xe9edf3, { own: true })); vm.position.set(x + (x < 700 ? -12 : 12), 30, z); G.add(vm);
      const sc2 = new T.Mesh(new T.BoxGeometry(1, 34, 26), glow(0x9fdcff)); sc2.position.set(x + (x < 700 ? 0 : 0), 36, z); G.add(sc2);
    }
    for (let i = 0; i < 8; i++) { const z = 120 + i * 270; const c = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, ARENA.w, 4), mat(0x1c1f27)); c.rotation.z = Math.PI / 2; c.position.set(ARENA.w / 2, 210 + Math.sin(i) * 20, z); G.add(c); }   // 頭上をわたる電線
  } else {
    // 開けた街：少し離れて、高い建物。奥ほど高く、霧に溶ける
    const gapX = key === 'plaza' ? 220 : 160;
    for (let z = -100, i = 0; z < ARENA.h + 300; i++) { const d = 200 + rnd() * 200, h = 260 + rnd() * 420; bldg(-gapX - 120, z + d / 2, 220, d, h, 11 + i); bldg(ARENA.w + gapX + 120, z + d / 2, 220, d, h * (0.7 + rnd() * 0.5), 41 + i); z += d + 30 + rnd() * 40; }
    for (let i = 0; i < 7; i++) { const w = 200 + rnd() * 160; bldg(-200 + i * 300, -gapX - 150 - rnd() * 200, w, 200, 360 + rnd() * 520, 81 + i); }
    // 街灯：遊ぶ場所の縁に沿って、細い柱と白い灯り
    const poleM = mat(0x8a92a2, { own: true, p: { metalness: 0.5, roughness: 0.35 } });
    for (let z = 200; z < ARENA.h; z += 420) for (const x of [-6, ARENA.w + 6]) {
      const pole = mesh(new T.CylinderGeometry(1.6, 2.2, 150, 8), poleM); pole.position.set(x, 75, z); G.add(pole);
      const arm = mesh(new T.BoxGeometry(34, 2, 3), poleM); arm.position.set(x + (x < 0 ? 16 : -16), 150, z); G.add(arm);
      const head = new T.Mesh(new T.BoxGeometry(14, 2.4, 6), glow(S.lamp)); head.position.set(x + (x < 0 ? 30 : -30), 148, z); G.add(head);
    }
    if (key === 'plaza') {
      // 広場：奥に時計塔、縁に植えこみと長いす
      const tw = mesh(new T.BoxGeometry(110, 520, 110), mat(0xf3eee6, { own: true })); tw.position.set(700, 260, -420); G.add(tw);
      const tt = mesh(new T.ConeGeometry(80, 120, 4), mat(0x9aa7b8, { own: true })); tt.position.set(700, 580, -420); tt.rotation.y = Math.PI / 4; G.add(tt);
      const clock = new T.Mesh(new T.CircleGeometry(30, 32), glow(0xfff1d6)); clock.position.set(700, 430, -364); G.add(clock);
      for (let i = 0; i < 9; i++) { const c = mesh(new T.CylinderGeometry(7, 8, 120, 12), mat(0xf1ece4, { own: true })); c.position.set(120 + i * 145, 60, -40); G.add(c); }   // 列柱
      const beam = mesh(new T.BoxGeometry(1260, 14, 20), mat(0xe8e1d6, { own: true })); beam.position.set(700, 126, -40); G.add(beam);
      for (let gz = 240; gz < ARENA.h; gz += 480) for (const gx of [-70, ARENA.w + 70]) {
        const p = new T.Group(); p.position.set(gx, 0, gz);
        const pot = mesh(new T.CylinderGeometry(34, 32, 14, 28), [mat(C3.potSide), mat(C3.pot), mat(C3.pot)]); pot.position.y = 7; p.add(pot);
        const tr = mesh(new T.CylinderGeometry(1.6, 2.2, 48, 6), mat(C3.trunk)); tr.position.y = 38; p.add(tr);
        const lf = mesh(new T.IcosahedronGeometry(26, 1), mat(0xe8bfc6, { p: { roughness: 0.8, flatShading: true } })); lf.position.y = 66; lf.scale.set(1, 0.85, 1); p.add(lf);   // 花の咲いた木
        const lf2 = mesh(new T.IcosahedronGeometry(14, 1), mat(0xf6dde1, { p: { roughness: 0.8, flatShading: true } })); lf2.position.set(-8, 76, -6); p.add(lf2);
        G.add(p);
      }
    } else {
      // 大通り・交差点：信号機。黄色がゆっくり点滅（だれも渡らない街）
      const sigAt = S.floor === 'cross' ? [[700 - 330, 1100 - 330], [700 + 330, 1100 - 330], [700 - 330, 1100 + 330], [700 + 330, 1100 + 330]] : [[-6, 420], [ARENA.w + 6, 1640]];
      R3D.sig = [];
      for (const [x, z] of sigAt) {
        const pole = mesh(new T.CylinderGeometry(1.8, 2.2, 120, 8), poleM); pole.position.set(x, 60, z); G.add(pole);
        const box = mesh(new T.BoxGeometry(10, 30, 8), mat(0x2b2f38)); box.position.set(x, 118, z); G.add(box);
        const l = new T.Mesh(new T.SphereGeometry(3.2, 10, 8), glow(0xffb43c)); l.position.set(x + (x < 700 ? 5.5 : -5.5), 118, z); G.add(l); R3D.sig.push(l);
      }
      // ガードレール（大通りの縁）と、止まったままの車（白い箱）
      if (key === 'avenue') for (const [x, z, r] of [[-120, 900, 0.1], [ARENA.w + 110, 300, -0.05], [ARENA.w + 120, 1900, 0.04]]) {
        const car = new T.Group(); car.position.set(x, 0, z); car.rotation.y = r;
        const b = mesh(new T.BoxGeometry(70, 22, 150), mat(0xe9edf3, { own: true, p: { metalness: 0.3, roughness: 0.3 } })); b.position.y = 16; car.add(b);
        const c = mesh(new T.BoxGeometry(60, 18, 80), mat(0x5a6476, { own: true, p: { metalness: 0.5, roughness: 0.15 } })); c.position.set(0, 36, 6); car.add(c);
        G.add(car);
      }
      if (S.siren) {   // 夜の交差点：赤と青の非常灯が、縁でゆっくり回る
        R3D.siren = [];
        for (const [x, z, col] of [[-30, 700, 0xff3c50], [ARENA.w + 30, 700, 0x5aa8ff], [-30, 1600, 0x5aa8ff], [ARENA.w + 30, 1600, 0xff3c50]]) {
          const l = new T.PointLight(col, 30000, 520, 2); l.position.set(x, 60, z); G.add(l);
          const b = new T.Mesh(new T.BoxGeometry(10, 6, 24), glow(col)); b.position.set(x, 40, z); G.add(b); R3D.siren.push([l, b]);
          const bar = mesh(new T.BoxGeometry(14, 30, 160), mat(0xe9edf3, { own: true })); bar.position.set(x + (x < 0 ? -10 : 10), 15, z + 110); G.add(bar);   // 立入禁止の柵
          const st = new T.Mesh(new T.BoxGeometry(15, 4, 160), glow(0xff3c50)); st.position.set(x + (x < 0 ? -10 : 10), 22, z + 110); G.add(st);
        }
      } else R3D.siren = null;
    }
  }
  // 降るもの
  R3D.fall = s3fall(S.fall, G);
}

// 降るもの：カメラのまわりの箱の中で、ぐるぐるまわして使う（数は少なめ、軽く）
function s3fall(kind, G) {
  const T = THREE, N = { rain: 900, drip: 220, petal: 260, dust: 320 }[kind] || 0;
  if (!N) return null;
  const B = { x: 900, y: 420, z: 1300 }, rnd = s3rnd(99), pos = new Float32Array(N * (kind === 'rain' || kind === 'drip' ? 6 : 3)), base = [];
  for (let i = 0; i < N; i++) base.push([rnd() * B.x, rnd() * B.y, rnd() * B.z, rnd()]);
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3));
  let obj;
  if (kind === 'rain' || kind === 'drip') obj = new T.LineSegments(geo, new T.LineBasicMaterial({ color: 0xdfe8f6, transparent: true, opacity: kind === 'rain' ? 0.38 : 0.28, fog: true }));
  else {
    const [c, g] = s3canvas(32, 32), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    gr.addColorStop(0, kind === 'petal' ? 'rgba(255,236,240,1)' : 'rgba(255,226,180,1)'); gr.addColorStop(0.5, kind === 'petal' ? 'rgba(246,206,214,.8)' : 'rgba(255,210,150,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
    obj = new T.Points(geo, new T.PointsMaterial({ map: s3tex(c), size: kind === 'petal' ? 7 : 4, transparent: true, depthWrite: false, opacity: kind === 'petal' ? 0.85 : 0.7, sizeAttenuation: true, blending: kind === 'dust' ? T.AdditiveBlending : T.NormalBlending }));
  }
  obj.frustumCulled = false; G.add(obj);
  return { kind, obj, pos, base, B, N };
}
function r3dStageTick(t) {
  const F = R3D.fall;
  if (F) {
    const { pos, base, B, N, kind } = F, ox = CAM.x - B.x / 2, oz = CAM.y - B.z * 0.75, line = kind === 'rain' || kind === 'drip';
    const vy = { rain: 900, drip: 520, petal: 26, dust: 9 }[kind];
    const wrap = (v, n) => ((v % n) + n) % n;
    for (let i = 0; i < N; i++) {
      const b = base[i];
      let x = b[0], y = wrap(b[1] - t * vy * (0.7 + b[3] * 0.6), B.y), z = b[2];
      if (kind === 'petal') { x += Math.sin(t * 0.7 + b[3] * 20) * 30 + t * 18; z += Math.cos(t * 0.5 + b[3] * 9) * 20; }
      if (kind === 'dust') { x += Math.sin(t * 0.3 + b[3] * 30) * 20; y = wrap(b[1] + t * vy * (b[3] - 0.3), B.y); }
      const X = ox + wrap(x - ox, B.x), Z = oz + wrap(z - oz, B.z);   // 世界に固定した粒を、カメラのまわりの箱へ折り返す
      if (line) { const L = kind === 'rain' ? 16 : 9, j = i * 6; pos[j] = X; pos[j + 1] = y; pos[j + 2] = Z; pos[j + 3] = X - 1.5; pos[j + 4] = y + L; pos[j + 5] = Z; }
      else { const j = i * 3; pos[j] = X; pos[j + 1] = y; pos[j + 2] = Z; }
    }
    F.obj.geometry.attributes.position.needsUpdate = true;
  }
  if (R3D.sig) { const on = Math.sin(t * 2.6) > 0; for (const l of R3D.sig) l.visible = on; }   // 信号の黄色：ゆっくり点滅
  if (R3D.siren) R3D.siren.forEach(([l, b], i) => { const k = 0.5 + 0.5 * Math.sin(t * 3 + i * 1.6); l.intensity = 8000 + 34000 * k; b.visible = k > 0.25; });
}
