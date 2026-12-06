// 描画：斜め見下ろしの街、キャラクター、演出、画面の表示
'use strict';

const cv = document.getElementById('cv'), cx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, S = 1, camX = 0, camY = 0;
const VIEW_TOP = 46, VIEW_BOT = 514, VIEW_MINW = 760;   // 見える範囲（ビルの1階から手すりまで）

function resize() {
  DPR = Math.min(2, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR;
  cv.style.width = W + 'px'; cv.style.height = H + 'px';
  S = H / (VIEW_BOT - VIEW_TOP);
  if (W / S < VIEW_MINW) S = W / VIEW_MINW;
  bg = null;
}
addEventListener('resize', resize);

// ---------- 背景（最初に一度だけ描いておく） ----------
let bg = null, bgS = 1;
function buildBg() {
  bgS = Math.min(2, S * DPR);
  const c = document.createElement('canvas');
  c.width = Math.ceil(WORLD.w * bgS); c.height = Math.ceil(600 * bgS);
  const g = c.getContext('2d');
  g.scale(bgS, bgS);
  const R = makeRng(7);
  // 地面
  g.fillStyle = '#1a1f2b'; g.fillRect(0, 0, WORLD.w, 600);
  // 歩道（上）
  g.fillStyle = '#c9ced8'; g.fillRect(0, 140, WORLD.w, 92);
  g.strokeStyle = 'rgba(40,50,70,.18)'; g.lineWidth = 1;
  for (let x = 0; x < WORLD.w; x += 46) { g.beginPath(); g.moveTo(x, 140); g.lineTo(x - 18, 232); g.stroke(); }
  for (let y = 163; y < 232; y += 23) { g.beginPath(); g.moveTo(0, y); g.lineTo(WORLD.w, y); g.stroke(); }
  // 縁石
  g.fillStyle = '#9aa2b2'; g.fillRect(0, 232, WORLD.w, 6);
  // 車道
  const rg = g.createLinearGradient(0, 238, 0, 440);
  rg.addColorStop(0, '#3a404e'); rg.addColorStop(1, '#2e3340');
  g.fillStyle = rg; g.fillRect(0, 238, WORLD.w, 202);
  g.fillStyle = 'rgba(235,240,250,.55)';
  for (let x = 0; x < WORLD.w; x += 120) g.fillRect(x, 336, 60, 5);
  // 横断歩道
  for (const cxp of [560, 2140, 3020]) for (let i = 0; i < 8; i++) g.fillRect(cxp + i * 18, 246, 10, 186);
  // 歩道（下）
  g.fillStyle = '#9aa2b2'; g.fillRect(0, 440, WORLD.w, 6);
  g.fillStyle = '#c3c9d4'; g.fillRect(0, 446, WORLD.w, 64);
  for (let x = 0; x < WORLD.w; x += 46) { g.strokeStyle = 'rgba(40,50,70,.16)'; g.beginPath(); g.moveTo(x, 446); g.lineTo(x - 12, 510); g.stroke(); }
  // 手すりと、その下の暗い水路
  g.fillStyle = '#0b0f18'; g.fillRect(0, 510, WORLD.w, 90);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(120,200,255,${R() * 0.25})`; g.fillRect(R() * WORLD.w, 530 + R() * 60, 20 + R() * 40, 2); }
  g.fillStyle = '#e8ecf2'; g.fillRect(0, 506, WORLD.w, 4);
  for (let x = 10; x < WORLD.w; x += 40) g.fillRect(x, 506, 3, 14);
  // ひび・汚れ（戦いのあと）
  for (let i = 0; i < 40; i++) {
    g.strokeStyle = 'rgba(10,10,20,.35)'; g.lineWidth = 1.2;
    let x = R() * WORLD.w, y = 245 + R() * 190; g.beginPath(); g.moveTo(x, y);
    for (let k = 0; k < 4; k++) { x += (R() - .5) * 30; y += (R() - .5) * 14; g.lineTo(x, y); } g.stroke();
  }
  // 建物（白亜のビル。正面の壁が見える）
  let x = -20;
  while (x < WORLD.w) {
    const w = 160 + R() * 160, h = 120;
    const shade = 205 + R() * 30 | 0;
    g.fillStyle = `rgb(${shade - 8},${shade - 2},${shade + 8})`; g.fillRect(x, 140 - h - 40, w, h + 40);
    // 窓の列
    for (let wy = 0; wy < 3; wy++) for (let wx = 12; wx < w - 20; wx += 26) {
      const lit = R() < 0.25;
      g.fillStyle = lit ? 'rgba(255,215,150,.85)' : 'rgba(30,40,60,.55)';
      g.fillRect(x + wx, 140 - h - 30 + wy * 30, 14, 18);
    }
    // 1階の店（ガラス）
    g.fillStyle = 'rgba(25,35,55,.85)'; g.fillRect(x + 10, 92, w - 20, 44);
    g.fillStyle = `hsla(${180 + R() * 140},90%,65%,.25)`; g.fillRect(x + 10, 92, w - 20, 44);
    g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + 14, 96, (w - 28) * 0.4, 6);
    // 境目の影
    g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + w - 4, 140 - h - 40, 4, h + 40);
    // 看板
    if (R() < 0.55) {
      const hue = R() < 0.5 ? 190 : 330;
      g.fillStyle = `hsl(${hue},90%,60%)`; g.shadowColor = g.fillStyle; g.shadowBlur = 10;
      g.fillRect(x + 20, 70, Math.min(110, w - 40), 14); g.shadowBlur = 0;
      g.fillStyle = '#0d1424'; g.font = 'bold 10px sans-serif';
      g.fillText(R() < 0.5 ? 'EDEN ─ ' + tr('あなたの暮らしに安らぎを') : 'CAFE · 24H', x + 24, 81);
    }
    x += w;
  }
  // 壁の付け根の影
  const sh = g.createLinearGradient(0, 140, 0, 165);
  sh.addColorStop(0, 'rgba(10,15,30,.45)'); sh.addColorStop(1, 'rgba(10,15,30,0)');
  g.fillStyle = sh; g.fillRect(0, 140, WORLD.w, 25);
  // 休憩所：ベンチと自販機
  const rx = REST.x;
  g.fillStyle = '#e9eef5'; g.fillRect(rx + 34, 120, 40, 86);
  g.fillStyle = '#69d6ff'; g.shadowColor = '#69d6ff'; g.shadowBlur = 16; g.fillRect(rx + 38, 128, 32, 40); g.shadowBlur = 0;
  g.fillStyle = '#2a3346'; for (let i = 0; i < 3; i++) g.fillRect(rx + 41 + i * 10, 172, 7, 10);
  g.fillStyle = '#8a6a4c'; g.fillRect(rx - 70, 176, 90, 10); g.fillRect(rx - 70, 160, 90, 6);
  g.fillStyle = '#555c6a'; g.fillRect(rx - 66, 186, 4, 18); g.fillRect(rx + 12, 186, 4, 18);
  // 街灯の根元（柱は手前に描く）
  return c;
}

// ---------- 1フレーム描く ----------
function draw() {
  if (!bg) bg = buildBg();
  const p = G.pl;
  const vw = W / S, vh = H / S;
  camX = clamp(lerp(camX, p.x - vw * 0.42, 0.12), 0, Math.max(0, WORLD.w - vw));
  camY = (VIEW_TOP + VIEW_BOT) / 2 - vh / 2;
  const shx = (Math.random() - .5) * G.shake, shy = (Math.random() - .5) * G.shake;
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx.fillStyle = '#0b0f18'; cx.fillRect(0, 0, W, H);
  // 空（ビルの上）
  const top = (0 - camY) * S;
  if (top > -200) {
    const sky = cx.createLinearGradient(0, 0, 0, Math.max(1, (20 - camY) * S));
    sky.addColorStop(0, '#2a1a2e'); sky.addColorStop(1, '#5a2a3a');
    cx.fillStyle = sky; cx.fillRect(0, 0, W, Math.max(0, (20 - camY) * S));
  }
  cx.save();
  cx.translate(shx, shy);
  cx.drawImage(bg, camX * bgS, Math.max(0, camY) * bgS, vw * bgS, Math.min(600 - Math.max(0, camY), vh) * bgS,
    0, Math.max(0, -camY) * S, W, Math.min(600 - Math.max(0, camY), vh) * S);
  cx.scale(S, S); cx.translate(-camX, -camY);

  // 封鎖のホログラム
  for (const gt of G.gates) {
    const a = 0.5 + 0.3 * Math.sin(G.t * 8);
    cx.fillStyle = `rgba(255,60,80,${a * 0.25})`; cx.fillRect(gt.x - 6, WORLD.top - 10, 12, WORLD.bottom - WORLD.top + 20);
    cx.strokeStyle = `rgba(255,80,100,${a})`; cx.lineWidth = 2;
    for (let y = WORLD.top; y < WORLD.bottom; y += 26) { cx.beginPath(); cx.moveTo(gt.x - 6, y); cx.lineTo(gt.x + 6, y + 13); cx.stroke(); }
  }
  // 休憩所の目印
  if (G.flags.restDone || Math.abs(p.x - REST.x) < 400) {
    const near = Math.abs(p.x - REST.x) < 70 && p.y < REST.y + 70;
    cx.fillStyle = near ? 'rgba(140,255,190,.35)' : 'rgba(140,255,190,.15)';
    cx.beginPath(); cx.ellipse(REST.x - 20, REST.y + 34, 70, 22, 0, 0, 7); cx.fill();
  }

  // 敵の予告線（ドローンが狙っている方向）
  for (const e of G.enemies) if (e.kind === 'drone' && e.st === 'charge') {
    const k = 1 - e.t / ENEMY.drone.charge;
    cx.strokeStyle = `rgba(255,40,60,${0.15 + k * 0.5})`; cx.lineWidth = 1 + k * 3;
    cx.setLineDash([10, 8]); cx.beginPath(); cx.moveTo(e.x, e.y - 28);
    cx.lineTo(e.x + Math.cos(e.face) * 360, e.y + Math.sin(e.face) * 360 - 28 * 0); cx.stroke(); cx.setLineDash([]);
  }

  // 影
  const ents = [{ k: 'pl', o: p, y: p.y }, { k: 'riko', o: G.riko, y: G.riko.y }];
  for (const e of G.enemies) ents.push({ k: e.kind, o: e, y: e.y });
  for (const f of G.fx) if (f.k === 'debris' || f.k === 'ghost' || f.k === 'ghostE') ents.push({ k: f.k, o: f, y: f.y });
  for (const n of ents) if (n.k !== 'ghost' && n.k !== 'ghostE') {
    const r = n.k === 'debris' ? 4 : n.k === 'riko' ? 10 : n.o.r || 14;
    cx.fillStyle = 'rgba(5,8,18,.45)'; cx.beginPath(); cx.ellipse(n.o.x, n.o.y + 2, r * 1.1, r * 0.45, 0, 0, 7); cx.fill();
  }
  ents.sort((a, b) => a.y - b.y);
  for (const n of ents) {
    if (n.k === 'pl') drawLeo(n.o);
    else if (n.k === 'riko') drawRiko(n.o);
    else if (n.k === 'drone') drawDrone(n.o);
    else if (n.k === 'droid') drawDroid(n.o);
    else if (n.k === 'debris') { const f = n.o; cx.save(); cx.translate(f.x, f.y - f.z); cx.rotate(f.rot); cx.fillStyle = '#e8ecf2'; cx.fillRect(-4, -3, 8, 6); cx.fillStyle = '#222'; cx.fillRect(-4, 1, 8, 2); cx.restore(); }
    else if (n.k === 'ghost') { const f = n.o; cx.globalAlpha = f.t / f.life * 0.35; cx.fillStyle = '#6fd8ff'; cx.beginPath(); cx.ellipse(f.x, f.y - 20, 12, 20, 0, 0, 7); cx.fill(); cx.globalAlpha = 1; }
    else if (n.k === 'ghostE') { const f = n.o; cx.globalAlpha = f.t / f.life * 0.35; cx.fillStyle = '#ff3b4e'; cx.beginPath(); cx.ellipse(f.x, f.y - 20, 14, 22, 0, 0, 7); cx.fill(); cx.globalAlpha = 1; }
  }

  // 弾
  for (const s of G.shots) {
    cx.save();
    cx.shadowColor = s.col; cx.shadowBlur = 12;
    cx.strokeStyle = s.col; cx.lineWidth = s.r * (s.from === 'pl' ? 1.2 : 1.4); cx.lineCap = 'round';
    const tl = s.from === 'pl' ? 0.025 : 0.04;
    cx.beginPath(); cx.moveTo(s.x - s.vx * tl, s.y - s.vy * tl - 18); cx.lineTo(s.x, s.y - 18); cx.stroke();
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(s.x, s.y - 18, s.r * 0.55, 0, 7); cx.fill();
    cx.restore();
  }
  // 演出
  for (const f of G.fx) {
    const a = Math.max(0, f.t / f.life);
    if (f.k === 'spark') { cx.strokeStyle = f.col; cx.globalAlpha = a; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(f.x, f.y); cx.lineTo(f.x - f.vx * 0.03, f.y - f.vy * 0.03); cx.stroke(); }
    else if (f.k === 'ring') { cx.strokeStyle = f.col; cx.globalAlpha = a; cx.lineWidth = 3 * a + 1; cx.beginPath(); cx.ellipse(f.x, f.y - 10, f.r * (1 - a) + 6, (f.r * (1 - a) + 6) * 0.6, 0, 0, 7); cx.stroke(); }
    else if (f.k === 'arc') { cx.strokeStyle = f.col; cx.globalAlpha = a; cx.lineWidth = 6; cx.beginPath(); cx.arc(f.x, f.y - 16, 52, f.face - 1, f.face + 1); cx.stroke(); }
    else if (f.k === 'dust') { cx.fillStyle = '#cfd6e4'; cx.globalAlpha = a * 0.5; cx.beginPath(); cx.arc(f.x, f.y, 6 * (1.4 - a), 0, 7); cx.fill(); }
    else if (f.k === 'heal') { cx.fillStyle = '#9fffc0'; cx.globalAlpha = a; cx.fillRect(f.x - 1.5, f.y - 30 - 1.5, 3, 3); }
    cx.globalAlpha = 1;
  }
  // 街灯（手前の柱）
  for (let lx = 140; lx < WORLD.w; lx += 420) {
    if (lx < camX - 40 || lx > camX + vw + 40) continue;
    cx.fillStyle = '#d9dee8'; cx.fillRect(lx, 400, 5, 46);
    cx.fillStyle = 'rgba(255,240,200,.12)'; cx.beginPath(); cx.ellipse(lx + 2, 446, 40, 12, 0, 0, 7); cx.fill();
  }
  // 数字・文字のポップ
  cx.textAlign = 'center';
  for (const q of G.pops) {
    cx.globalAlpha = Math.min(1, q.t / q.life * 2);
    cx.font = '900 20px "Hiragino Sans","Noto Sans JP",sans-serif';
    cx.lineWidth = 4; cx.strokeStyle = 'rgba(10,10,20,.8)'; cx.strokeText(q.text, q.x, q.y);
    cx.fillStyle = q.col; cx.fillText(q.text, q.x, q.y);
  }
  cx.globalAlpha = 1;
  cx.restore();

  // 画面全体の色
  if (G.slow > 0) { cx.fillStyle = 'rgba(60,140,255,.12)'; cx.fillRect(0, 0, W, H); }
  if (G.flash > 0) { cx.fillStyle = `rgba(255,250,230,${G.flash * 0.35})`; cx.fillRect(0, 0, W, H); }
  if (p.hp < P.hp * 0.35 && !p.dead) {
    const v = cx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.9);
    v.addColorStop(0, 'rgba(255,0,30,0)'); v.addColorStop(1, `rgba(255,0,30,${0.25 + 0.1 * Math.sin(G.t * 6)})`);
    cx.fillStyle = v; cx.fillRect(0, 0, W, H);
  }
  if (G.cine && G.cine.kind === 'redeye') { cx.fillStyle = `rgba(160,0,20,${0.15 + 0.1 * Math.sin(G.t * 10)})`; cx.fillRect(0, 0, W, H); }
  if (p.dead) { cx.fillStyle = `rgba(0,0,0,${Math.min(0.85, p.dead * 0.6)})`; cx.fillRect(0, 0, W, H); }
  drawHud();
}

// ---------- キャラクター ----------
const sx = (o) => o.x, sy = (o) => o.y;
function eyesOf(face, x, y, col, w) {
  // 下・横を向いているときだけ目が見える
  const fx = Math.cos(face), fy = Math.sin(face);
  if (fy < -0.6) return;
  const off = fx * 4;
  cx.fillStyle = col;
  cx.beginPath(); cx.ellipse(x - 4 + off, y, w, w * 1.35, 0, 0, 7); cx.fill();
  cx.beginPath(); cx.ellipse(x + 4 + off, y, w, w * 1.35, 0, 0, 7); cx.fill();
}
function drawLeo(p) {
  if (p.dead > 0.8) return;
  if (p.inv > 0 && !p.finisher && Math.floor(G.t * 20) % 2 && p.dash <= 0) cx.globalAlpha = 0.5;
  const x = p.x, y = p.y, bob = Math.abs(Math.sin(p.walk)) * 2;
  const fx = Math.cos(p.face), fy = Math.sin(p.face);
  // 光刃警棒（ふだんは腰に下げた短い警棒）
  if (p.slash <= 0 && !p.finisher) { cx.fillStyle = '#e9eef5'; cx.fillRect(x + 9, y - 18, 3, 10); cx.fillStyle = '#6fd8ff'; cx.fillRect(x + 9, y - 9, 3, 2); }
  // 足
  cx.fillStyle = '#1b2233';
  cx.fillRect(x - 6, y - 8 + Math.sin(p.walk) * 2, 5, 8); cx.fillRect(x + 1, y - 8 - Math.sin(p.walk) * 2, 5, 8);
  // 外套
  cx.fillStyle = '#2f6fd6';
  cx.beginPath(); cx.moveTo(x - 9, y - 26 - bob); cx.lineTo(x + 9, y - 26 - bob); cx.lineTo(x + 13, y - 5); cx.lineTo(x - 13, y - 5); cx.closePath(); cx.fill();
  cx.fillStyle = '#20509e'; cx.fillRect(x - 1, y - 25 - bob, 2, 20);
  cx.fillStyle = '#ffd36b'; cx.fillRect(x - 9, y - 18 - bob, 18, 2);
  // 頭
  const hy = y - 38 - bob;
  cx.fillStyle = '#ffe3cf'; cx.beginPath(); cx.arc(x, hy, 12, 0, 7); cx.fill();
  cx.fillStyle = '#2b2530';
  cx.beginPath(); cx.arc(x, hy - 3, 12.5, Math.PI * 1.02, Math.PI * 1.98); cx.fill();
  if (fy < -0.6) { cx.beginPath(); cx.arc(x, hy, 12.5, 0, 7); cx.fill(); }
  else { cx.beginPath(); cx.moveTo(x - 12, hy - 3); cx.lineTo(x - 6 + fx * 4, hy + 1); cx.lineTo(x + fx * 4, hy - 4); cx.lineTo(x + 7 + fx * 4, hy + 1); cx.lineTo(x + 12, hy - 3); cx.fill(); }
  eyesOf(p.face, x, hy + 3, '#1d3b6e', 2.6);
  if (fy >= -0.6) { cx.fillStyle = '#fff'; cx.fillRect(x - 5 + fx * 4, hy + 0.5, 1.5, 1.5); cx.fillRect(x + 3 + fx * 4, hy + 0.5, 1.5, 1.5); }
  // 斬撃
  if (p.slash > 0 || (p.finisher && p.finisher.t > 0.12)) {
    const C = COMBO[p.step];
    const k = p.finisher ? 1 : 1 - p.slash / p.slashMax;
    const parry = inParry();
    cx.save(); cx.translate(x, y - 18);
    // 1撃目は上から下、2撃目は逆向き、3撃目は一回転
    const arc = p.finisher ? 1.15 : C.spin ? Math.PI : C.arc;
    let a0 = p.face - arc * (C.dir || 1), a1 = p.face + arc * (C.dir || 1);
    if (C.spin && !p.finisher) { a0 = p.face + Math.PI; a1 = p.face + Math.PI * 3; }
    const cur = lerp(a0, a1, Math.min(1, k * (C.spin ? 1.6 : 2.2)));
    cx.strokeStyle = parry ? 'rgba(255,245,190,.9)' : C.spin ? 'rgba(160,230,255,.9)' : 'rgba(200,240,255,.85)';
    cx.lineWidth = p.finisher ? 10 : C.spin ? 9 : 6; cx.lineCap = 'round';
    const rad = p.finisher ? 64 : C.spin ? 62 : 50;
    cx.beginPath(); cx.arc(0, 0, rad, Math.min(a0, cur), Math.max(a0, cur)); cx.stroke();
    cx.strokeStyle = '#ffffff'; cx.lineWidth = 2.5;
    cx.beginPath(); cx.moveTo(Math.cos(cur) * 12, Math.sin(cur) * 12); cx.lineTo(Math.cos(cur) * (rad + 4), Math.sin(cur) * (rad + 4)); cx.stroke();
    cx.restore();
  }
  // はじくタイミングの目安：攻撃が近づくと輪がちぢみ、黄色になったら BLADE
  const th = !p.dead && !p.finisher && threat();
  if (th) {
    const ok = th.t < P.parryWin - 0.02;
    const r = 18 + Math.min(th.t, 0.6) * 90;
    cx.strokeStyle = th.heavy ? 'rgba(255,40,70,.8)' : ok ? 'rgba(255,230,90,.95)' : 'rgba(255,255,255,.55)';
    cx.lineWidth = ok ? 4 : 2;
    cx.beginPath(); cx.ellipse(x, y - 16, r, r * 0.8, 0, 0, 7); cx.stroke();
  }
  if (G.tutPrompt > 0 && th && !th.heavy) {
    cx.font = '900 18px "Hiragino Sans","Noto Sans JP",sans-serif'; cx.textAlign = 'center';
    cx.lineWidth = 4; cx.strokeStyle = 'rgba(10,10,20,.85)';
    const msg = tr('今だ！BLADE');
    cx.strokeText(msg, x, y - 66); cx.fillStyle = '#ffe66b'; cx.fillText(msg, x, y - 66);
  }
  cx.globalAlpha = 1;
}
function drawRiko(r) {
  const x = r.x, y = r.y, hop = Math.abs(Math.sin(r.walk)) * 3 + r.hop * 6;
  // 小さな足
  cx.fillStyle = '#56607a';
  cx.fillRect(x - 6, y - 5 + Math.sin(r.walk) * 1.5, 4, 5); cx.fillRect(x + 2, y - 5 - Math.sin(r.walk) * 1.5, 4, 5);
  // まるい体
  const by = y - 15 - hop;
  cx.fillStyle = '#f3f6fb'; cx.beginPath(); cx.ellipse(x, by, 12, 11, 0, 0, 7); cx.fill();
  cx.strokeStyle = '#b9c3d6'; cx.lineWidth = 1.2; cx.stroke();
  // 顔のパネルとカメラアイ
  const fx = Math.cos(r.face), fy = Math.sin(r.face);
  const red = r.eye > 0;
  {
    cx.fillStyle = '#1b2233'; cx.beginPath(); cx.ellipse(x + fx * 3, by - 1, 8, 5, 0, 0, 7); cx.fill();
    cx.fillStyle = red ? '#ff2240' : '#6fd8ff'; cx.shadowColor = cx.fillStyle; cx.shadowBlur = 8;
    cx.beginPath(); cx.arc(x + fx * 4 - 3, by - 1, 1.8, 0, 7); cx.arc(x + fx * 4 + 3, by - 1, 1.8, 0, 7); cx.fill(); cx.shadowBlur = 0;
  }
  // アンテナ
  cx.strokeStyle = '#b9c3d6'; cx.lineWidth = 1.5; cx.beginPath(); cx.moveTo(x, by - 11); cx.lineTo(x + 2, by - 18); cx.stroke();
  cx.fillStyle = red ? '#ff2240' : '#ffb36b'; cx.beginPath(); cx.arc(x + 2, by - 19, 2.2, 0, 7); cx.fill();
  // お茶を淹れているところ
  if (r.pour > 0) {
    cx.fillStyle = '#d8b48a'; cx.fillRect(x - 24, by + 2, 9, 8);
    cx.fillStyle = '#8fd0ff'; cx.beginPath(); cx.ellipse(x - 12, by - 6, 6, 5, 0.4, 0, 7); cx.fill();
    cx.strokeStyle = 'rgba(255,255,255,.5)'; cx.lineWidth = 1.5;
    for (let i = 0; i < 3; i++) { const t = (G.t * 1.5 + i / 3) % 1; cx.globalAlpha = 1 - t; cx.beginPath(); cx.moveTo(x - 20 + i * 3, by - t * 22); cx.lineTo(x - 19 + i * 3 + Math.sin(t * 9) * 2, by - 6 - t * 22); cx.stroke(); }
    cx.globalAlpha = 1;
  }
}
function enemyBars(e, yTop) {
  if (e.hp >= e.maxhp && e.post <= 0) return;
  const w = 34, x = e.x - w / 2;
  cx.fillStyle = 'rgba(0,0,0,.6)'; cx.fillRect(x - 1, yTop - 1, w + 2, 8);
  cx.fillStyle = '#ff5a6a'; cx.fillRect(x, yTop, w * Math.max(0, e.hp / e.maxhp), 3);
  cx.fillStyle = e.broken > 0 ? '#fff2a8' : '#ffa24b'; cx.fillRect(x, yTop + 4, w * (e.post / e.maxpost), 2);
}
function telegraph(e, y) {
  if (e.st === 'windup') {
    const heavy = e.atk === 'heavy';
    cx.font = '900 18px "Hiragino Sans","Noto Sans JP",sans-serif'; cx.textAlign = 'center';
    const s = 1 + 0.15 * Math.sin(G.t * 30);
    cx.save(); cx.translate(e.x, y); cx.scale(s, s);
    cx.fillStyle = heavy ? '#ff2240' : '#ffd23b'; cx.shadowColor = cx.fillStyle; cx.shadowBlur = 12;
    cx.fillText(heavy ? '危' : '!', 0, 0); cx.restore();
    if (heavy) { cx.strokeStyle = 'rgba(255,30,60,.6)'; cx.lineWidth = 3; cx.beginPath(); cx.ellipse(e.x, e.y, 26, 12, 0, 0, 7); cx.stroke(); }
  }
  if (e.broken > 0) {
    cx.save(); cx.font = '900 13px "Hiragino Sans","Noto Sans JP",sans-serif'; cx.textAlign = 'center';
    cx.fillStyle = '#fff2a8'; cx.shadowColor = '#ffb000'; cx.shadowBlur = 10;
    cx.fillText(tr('とどめ'), e.x, y);
    cx.strokeStyle = `rgba(255,230,140,${0.5 + 0.4 * Math.sin(G.t * 10)})`; cx.lineWidth = 2;
    cx.beginPath(); cx.ellipse(e.x, e.y, 30, 13, 0, 0, 7); cx.stroke();
    cx.restore();
  }
}
function drawDrone(e) {
  const z = 26 + Math.sin(e.bob) * 4, x = e.x, y = e.y - z;
  if (e.spawnT > 0) cx.globalAlpha = 1 - e.spawnT / 0.6;
  cx.save(); cx.translate(x, y);
  if (e.broken > 0) cx.rotate(Math.sin(G.t * 12) * 0.3);
  cx.fillStyle = e.hurt > 0 ? '#ffffff' : '#eef1f6';
  cx.beginPath(); cx.ellipse(0, 0, 17, 11, 0, 0, 7); cx.fill();
  cx.fillStyle = '#151a26'; cx.fillRect(-17, -2, 34, 5);
  cx.fillStyle = '#d8dce6'; cx.beginPath(); cx.ellipse(-20, -4, 6, 2, 0, 0, 7); cx.ellipse(20, -4, 6, 2, 0, 0, 7); cx.fill();
  const fx = Math.cos(e.face);
  cx.fillStyle = e.st === 'charge' ? '#ff8090' : '#ff2240'; cx.shadowColor = '#ff2240'; cx.shadowBlur = e.st === 'charge' ? 18 : 8;
  cx.beginPath(); cx.arc(fx * 8, 1, e.st === 'charge' ? 4 : 3, 0, 7); cx.fill();
  cx.restore();
  cx.globalAlpha = 1;
  enemyBars(e, y - 24);
  telegraph(e, y - 30);
}
function drawDroid(e) {
  const x = e.x, y = e.y;
  if (e.spawnT > 0) cx.globalAlpha = 1 - e.spawnT / 0.6;
  const fx = Math.cos(e.face), fy = Math.sin(e.face);
  const lean = e.st === 'windup' ? -fx * 3 : e.st === 'strike' || e.st === 'lunge' ? fx * 5 : 0;
  cx.save(); cx.translate(x + lean, y);
  if (e.broken > 0) cx.rotate(Math.sin(G.t * 9) * 0.08);
  // 足
  cx.fillStyle = '#1b1f2a';
  cx.fillRect(-7, -12 + Math.sin(e.walk) * 2, 5, 12); cx.fillRect(2, -12 - Math.sin(e.walk) * 2, 5, 12);
  // 胴（白いセラミック装甲）
  cx.fillStyle = e.hurt > 0 ? '#ffffff' : '#e6eaf1';
  cx.beginPath(); cx.moveTo(-12, -40); cx.lineTo(12, -40); cx.lineTo(9, -12); cx.lineTo(-9, -12); cx.closePath(); cx.fill();
  cx.fillStyle = '#151a26'; cx.fillRect(-9, -30, 18, 4);
  // 腕
  const armA = e.st === 'windup' ? -2.2 : e.st === 'strike' ? 0.6 : e.st === 'lunge' ? 0 : 1.2;
  const side = fx >= 0 ? 1 : -1;
  cx.strokeStyle = '#cfd4de'; cx.lineWidth = 5; cx.lineCap = 'round';
  cx.beginPath(); cx.moveTo(side * 11, -36);
  cx.lineTo(side * 11 + Math.cos(armA) * 16 * side, -36 + Math.sin(armA) * 16); cx.stroke();
  if (e.st === 'windup' || e.st === 'strike' || e.st === 'lunge') {
    cx.strokeStyle = e.atk === 'heavy' ? '#ff2240' : '#ffe08a'; cx.lineWidth = 2; cx.shadowColor = cx.strokeStyle; cx.shadowBlur = 8;
    const ex = side * 11 + Math.cos(armA) * 16 * side, ey = -36 + Math.sin(armA) * 16;
    cx.beginPath(); cx.moveTo(ex, ey); cx.lineTo(ex + Math.cos(armA) * 14 * side, ey + Math.sin(armA) * 14); cx.stroke(); cx.shadowBlur = 0;
  }
  // 頭と赤い目
  cx.fillStyle = e.hurt > 0 ? '#fff' : '#f1f3f8'; cx.beginPath(); cx.ellipse(0, -48, 10, 9, 0, 0, 7); cx.fill();
  if (fy > -0.6) {
    cx.fillStyle = '#151a26'; cx.fillRect(-8 + fx * 2, -51, 16, 5);
    cx.fillStyle = '#ff2240'; cx.shadowColor = '#ff2240'; cx.shadowBlur = 10;
    cx.fillRect(-3 + fx * 4, -50, 6, 3); cx.shadowBlur = 0;
  }
  cx.restore(); cx.globalAlpha = 1;
  enemyBars(e, y - 70);
  telegraph(e, y - 76);
}

// ---------- 画面の表示（HP・会話） ----------
// 会話ウィンドウの裏に敵や弾がいるか（いれば、ウィンドウを薄くする）
function behindTalk() {
  const b = talkBox.getBoundingClientRect();
  const hit = (x, y) => { const X = (x - camX) * S, Y = (y - camY) * S; return X > b.left - 10 && X < b.right + 10 && Y > b.top - 10 && Y < b.bottom + 30; };
  for (const e of G.enemies) if (hit(e.x, e.y - 40)) return true;
  for (const s of G.shots) if (s.from === 'en' && hit(s.x, s.y - 18)) return true;
  return hit(G.pl.x, G.pl.y - 50);
}
const hpFill = document.getElementById('hpFill'), talkBox = document.getElementById('talk'),
  talkName = document.getElementById('talkName'), talkText = document.getElementById('talkText'),
  okBtn = document.getElementById('bOk'), cine = document.getElementById('cine');
let lastTalk = null;
function drawHud() {
  hpFill.style.width = Math.max(0, G.pl.hp / P.hp * 100) + '%';
  hpFill.classList.toggle('low', G.pl.hp < P.hp * 0.35);
  const k = G.talking;
  talkBox.hidden = !k;
  if (k) {
    if (lastTalk !== k) {
      lastTalk = k;
      talkName.textContent = NAMES[k.who] ? tr(NAMES[k.who]) + (k.radio ? tr('（通信）') : '') : '';
      talkName.className = 'name ' + k.who;
      talkBox.classList.toggle('radio', !!k.radio);
      talkBox.classList.toggle('block', !!k.block);
    }
    talkText.textContent = k.text.slice(0, Math.floor(k.shown));
    talkBox.classList.toggle('see', !k.block && behindTalk());
    talkBox.classList.toggle('glitch', !!k.glitch && k.shown > k.text.length * 0.45 && k.shown < k.text.length * 0.62);
  }
  const p = G.pl;
  const canRest = G.flags.restDone && Math.abs(p.x - REST.x) < 70 && p.y < REST.y + 70 && p.hp < P.hp && !G.block;
  okBtn.hidden = !canRest;
  if (G.cine && G.cine.kind === 'title') {
    cine.hidden = false; cine.style.opacity = Math.min(1, G.cine.t, 3.2 - G.cine.t);
  } else cine.hidden = true;
}

Object.assign(EN, {
  'あなたの暮らしに安らぎを': 'Peace for your everyday',
  'とどめ': 'FINISH',
  '（通信）': ' (comm)',
  '今だ！BLADE': 'NOW! BLADE',
});
