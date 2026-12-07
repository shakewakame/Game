// 見た目のテスト：一枚絵の背景 ＋ 設定画から切り抜いたキャラ ＋ 光の演出
// 戦闘の中身は ../js/game.js をそのまま使い、描画だけをここで作り直す
'use strict';

// ---------- 背景と歩ける範囲 ----------
// 世界の座標 = 背景画像のピクセル ÷ 3（キャラの大きさや速さの調整値を、そのまま使うため）
const PX = 3, BG_W = 1920, BG_H = 1280;
const FLOOR = [[0, 585], [1920, 205], [1920, 560], [1300, 815], [880, 985], [230, 1215], [60, 1120], [40, 830], [0, 800]]
  .map(([x, y]) => ({ x: x / PX, y: y / PX }));
WORLD.w = BG_W / PX; WORLD.top = 0; WORLD.bottom = BG_H / PX;
REST.x = -9999;   // このテストに休憩所はない

function inPoly(x, y) {
  let c = false;
  for (let i = 0, j = FLOOR.length - 1; i < FLOOR.length; j = i++) {
    const a = FLOOR[i], b = FLOOR[j];
    if ((a.y > y) !== (b.y > y) && x < (b.x - a.x) * (y - a.y) / (b.y - a.y) + a.x) c = !c;
  }
  return c;
}
WORLD.walk = (o) => {
  if (inPoly(o.x, o.y)) return;
  // 外に出たら、いちばん近い縁へ戻す
  let best = null, bd = 1e9;
  for (let i = 0, j = FLOOR.length - 1; i < FLOOR.length; j = i++) {
    const a = FLOOR[j], b = FLOOR[i], dx = b.x - a.x, dy = b.y - a.y;
    const t = clamp(((o.x - a.x) * dx + (o.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
    const px = a.x + dx * t, py = a.y + dy * t, d = Math.hypot(o.x - px, o.y - py);
    if (d < bd) { bd = d; best = { x: px, y: py }; }
  }
  // 少しだけ内側へ
  const cxp = 300, cyp = 260;
  o.x = best.x + (cxp - best.x) * 0.01; o.y = best.y + (cyp - best.y) * 0.01;
};
// 奥行き：ビルの並びと平行な線ほど同じ距離。手前ほど大きく描く
const depth = (x, y) => y + 0.198 * x;
const persp = (x, y) => 0.82 + 0.36 * clamp((depth(x, y) - 195) / 225, 0, 1);

// ---------- 敵の出かた（倒すと次の組が出る） ----------
const WAVES = [
  [['droid', 470, 230]],
  [['drone', 520, 170], ['drone', 430, 330]],
  [['droid', 500, 200], ['drone', 420, 310]],
  [['droid', 520, 190, 1], ['droid', 450, 300, 1], ['drone', 560, 230]],
];
let waveNo = 0;
ZONES.length = 0;
ZONES.push({ x0: -200, x1: 99999, waves: [WAVES[0]], intro: 'none', outro: 'next' });
const STORY = {
  next() {
    waveNo++;
    ZONES[0].waves = [WAVES[waveNo % WAVES.length]];
    setTimeout(() => { G.cleared[0] = false; }, 1600);
  },
};
// 説明のセリフは出さない（テスト用）
for (const k of ['parry', 'reflect', 'just', 'break', 'finish', 'heavySeen', 'heavyHit']) tutSeen[k] = true;

// ---------- 画像 ----------
const IMG = {};
function load(name, src) { return new Promise(ok => { const i = new Image(); i.onload = () => { IMG[name] = i; ok(); }; i.onerror = ok; i.src = src; }); }
// 影と、白く光らせる用のシルエットを作っておく
function silhouette(img, col) {
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height);
  return c;
}

// ---------- 画面 ----------
const cv = document.getElementById('cv'), cx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, S = 1, camX = 0, camY = 0;
function resize() {
  DPR = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight;
  cv.width = W * DPR; cv.height = H * DPR; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  S = Math.max(W / 560, H / 330);
}
addEventListener('resize', resize);

// 漂う花びらと光の粒
const petals = Array.from({ length: 26 }, () => ({ x: rr(0, 640), y: rr(0, 427), z: rr(10, 80), s: rr(2, 4.5), r: rr(0, 6), v: rr(0.5, 1.5) }));

function draw(dt) {
  const p = G.pl;
  const vw = W / S, vh = H / S;
  camX = clamp(lerp(camX, p.x - vw / 2, 0.1), 0, BG_W / PX - vw);
  camY = clamp(lerp(camY, p.y - vh * 0.55, 0.1), 0, BG_H / PX - vh);
  const shx = (Math.random() - .5) * G.shake, shy = (Math.random() - .5) * G.shake;
  cx.setTransform(DPR, 0, 0, DPR, 0, 0);
  cx.imageSmoothingQuality = 'high';
  // 背景
  cx.drawImage(IMG.bg, (camX - shx / S) * PX, (camY - shy / S) * PX, vw * PX, vh * PX, 0, 0, W, H);
  cx.save();
  cx.translate(shx, shy); cx.scale(S, S); cx.translate(-camX, -camY);

  // 街灯のゆらぐ光
  cx.globalCompositeOperation = 'lighter';
  for (const [lx, ly] of [[262, 392], [615, 300], [965, 215], [1265, 168], [1555, 105]]) {
    const x = lx / PX, y = ly / PX, a = 0.16 + 0.05 * Math.sin(G.t * 3 + lx);
    const gr = cx.createRadialGradient(x, y, 0, x, y, 26);
    gr.addColorStop(0, `rgba(255,200,120,${a})`); gr.addColorStop(1, 'rgba(255,200,120,0)');
    cx.fillStyle = gr; cx.beginPath(); cx.arc(x, y, 26, 0, 7); cx.fill();
  }
  cx.globalCompositeOperation = 'source-over';

  // ドローンの予告線
  for (const e of G.enemies) if (e.kind === 'drone' && e.st === 'charge') {
    const k = 1 - e.t / ENEMY.drone.charge;
    cx.globalCompositeOperation = 'lighter';
    cx.strokeStyle = `rgba(255,40,70,${0.1 + k * 0.45})`; cx.lineWidth = 1 + k * 3;
    cx.setLineDash([8, 6]); cx.beginPath(); cx.moveTo(e.x, e.y - 30);
    cx.lineTo(e.x + Math.cos(e.face) * 360, e.y + Math.sin(e.face) * 360); cx.stroke(); cx.setLineDash([]);
    cx.globalCompositeOperation = 'source-over';
  }

  // キャラクターを奥から順に
  const ents = [{ k: 'leo', o: p }, { k: 'riko', o: G.riko }];
  for (const e of G.enemies) ents.push({ k: e.kind, o: e });
  for (const f of G.fx) if (f.k === 'ghost' || f.k === 'ghostE' || f.k === 'debris') ents.push({ k: f.k, o: f });
  ents.sort((a, b) => depth(a.o.x, a.o.y) - depth(b.o.x, b.o.y));
  // 長い影（左上からの光で、右下へ伸びる）を先にまとめて
  for (const n of ents) shadowOf(n);
  for (const n of ents) {
    if (n.k === 'leo') drawLeo(n.o);
    else if (n.k === 'riko') drawRiko(n.o);
    else if (n.k === 'drone') drawDrone(n.o);
    else if (n.k === 'droid') drawDroid(n.o);
    else if (n.k === 'ghost') ghost(n.o, IMG.leoG, 50);
    else if (n.k === 'ghostE') ghost(n.o, IMG.droidG, 70);
    else if (n.k === 'debris') { const f = n.o; cx.save(); cx.translate(f.x, f.y - f.z); cx.rotate(f.rot); cx.fillStyle = '#f4f5f8'; cx.fillRect(-3, -2, 6, 4); cx.fillStyle = '#2a2d36'; cx.fillRect(-3, 1, 6, 1.5); cx.restore(); }
  }
  drawShots(); drawFx();

  // 花びら
  for (const q of petals) {
    q.x += dt * 9 * q.v; q.y += dt * 5 * q.v; q.r += dt * 2;
    if (q.x > camX + vw + 10) q.x = camX - 10; if (q.y > camY + vh + 10) q.y = camY - 10;
    if (q.x < camX - 20) q.x = camX + vw; if (q.y < camY - 20) q.y = camY + vh;
    cx.save(); cx.translate(q.x, q.y - q.z * 0.3); cx.rotate(q.r); cx.scale(1, Math.abs(Math.sin(q.r * 1.3)) * 0.7 + 0.3);
    cx.fillStyle = 'rgba(255,190,215,.8)'; cx.beginPath(); cx.ellipse(0, 0, q.s, q.s * 0.6, 0, 0, 7); cx.fill(); cx.restore();
  }
  // 文字のポップ
  cx.textAlign = 'center';
  for (const q of G.pops) {
    cx.globalAlpha = Math.min(1, q.t / q.life * 2);
    cx.font = '900 13px "Noto Sans JP",sans-serif';
    cx.lineWidth = 3.5; cx.strokeStyle = 'rgba(30,25,70,.95)'; cx.strokeText(q.text, q.x, q.y);
    cx.fillStyle = q.col; cx.fillText(q.text, q.x, q.y);
  }
  cx.globalAlpha = 1;
  cx.restore();

  // 画面全体の色（光の筋、ふちの暗さ）
  cx.globalCompositeOperation = 'screen';
  const lr = cx.createLinearGradient(0, 0, W * 0.6, H);
  lr.addColorStop(0, 'rgba(255,220,190,.16)'); lr.addColorStop(0.5, 'rgba(255,220,190,0)');
  cx.fillStyle = lr; cx.fillRect(0, 0, W, H);
  cx.globalCompositeOperation = 'source-over';
  const vg = cx.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.75);
  vg.addColorStop(0, 'rgba(40,30,80,0)'); vg.addColorStop(1, 'rgba(40,30,80,.35)');
  cx.fillStyle = vg; cx.fillRect(0, 0, W, H);
  if (G.slow > 0) { cx.fillStyle = 'rgba(90,150,255,.12)'; cx.fillRect(0, 0, W, H); }
  if (G.flash > 0) { cx.fillStyle = `rgba(255,255,245,${G.flash * 0.4})`; cx.fillRect(0, 0, W, H); }
  if (p.dead) { cx.fillStyle = `rgba(20,15,40,${Math.min(0.8, p.dead * 0.6)})`; cx.fillRect(0, 0, W, H); }
  hud();
}

// ---------- キャラクターの描き方（切り絵の動き） ----------
function shadowOf(n) {
  const o = n.o; if (n.k === 'ghost' || n.k === 'ghostE' || n.k === 'debris') return;
  if (n.k === 'leo' && o.dead > 0.8) return;
  const k = persp(o.x, o.y);
  const r = (n.k === 'riko' ? 9 : n.k === 'droid' ? 13 : n.k === 'drone' ? 11 : 12) * k;
  cx.fillStyle = 'rgba(70,60,120,.32)';
  cx.beginPath(); cx.ellipse(o.x, o.y, r * 1.2, r * 0.45, 0, 0, 7); cx.fill();
  // 右下へ伸びる長い影
  const img = n.k === 'leo' ? IMG.leoS : n.k === 'riko' ? IMG.rikoS : n.k === 'droid' ? IMG.droidS : null;
  if (!img) return;
  const h = (n.k === 'leo' ? 50 : n.k === 'riko' ? 26 : 58) * k, w = h * img.width / img.height;
  cx.save(); cx.globalAlpha = 0.22; cx.translate(o.x, o.y);
  cx.transform(1, 0, 0.9, 0.45, 0, 0); cx.scale(1, -1);
  cx.drawImage(img, -w / 2, -h, w, h); cx.restore();
}
function sprite(img, x, y, h, flip, opt = {}) {
  const w = h * img.width / img.height;
  cx.save(); cx.translate(x, y);
  if (opt.rot) cx.rotate(opt.rot);
  cx.scale(flip ? -1 : 1, 1);
  if (opt.sq) cx.scale(1 + opt.sq, 1 - opt.sq);
  cx.drawImage(img, -w / 2, -h, w, h);
  if (opt.white > 0 && opt.whiteImg) { cx.globalAlpha = opt.white; cx.drawImage(opt.whiteImg, -w / 2, -h, w, h); }
  cx.restore();
}
function ghost(f, img, h) {
  if (!img) return;
  const k = persp(f.x, f.y);
  cx.save(); cx.globalCompositeOperation = 'lighter'; cx.globalAlpha = f.t / f.life * 0.45;
  sprite(img, f.x, f.y, h * k, false); cx.restore();
}
function drawLeo(p) {
  if (p.dead > 0.8) return;
  const k = persp(p.x, p.y);
  const moving = Math.hypot(p.vx, p.vy) > 10;
  const bob = moving ? Math.abs(Math.sin(p.walk)) * 2.2 : Math.sin(G.t * 2.5) * 0.5;
  const fx = Math.cos(p.face);
  const atk = p.slash > 0 || (p.finisher && p.finisher.t > 0.1);
  const img = atk ? IMG.leoSide : IMG.leoFront;
  const flip = atk ? fx < 0 : false;
  const lean = moving ? clamp(p.vx / 900, -0.12, 0.12) : 0;
  const blink = p.inv > 0 && !p.finisher && Math.floor(G.t * 20) % 2 && p.dash <= 0;
  cx.globalAlpha = blink ? 0.55 : 1;
  sprite(img, p.x, p.y - bob, 50 * k, flip, { rot: lean + (atk ? fx * 0.08 : 0), sq: moving ? Math.sin(p.walk * 2) * 0.03 : 0 });
  cx.globalAlpha = 1;
  if (atk) slashFx(p, k);
  // はじくタイミングの輪
  const th = !p.dead && !p.finisher && threat();
  if (th) {
    const ok = th.t < P.parryWin - 0.02, r = (16 + Math.min(th.t, 0.6) * 80) * k;
    cx.save(); cx.globalCompositeOperation = 'lighter';
    cx.strokeStyle = th.heavy ? 'rgba(255,50,80,.85)' : ok ? 'rgba(255,225,110,.95)' : 'rgba(220,235,255,.6)';
    cx.lineWidth = ok ? 2.5 : 1.3; cx.beginPath(); cx.ellipse(p.x, p.y - 4, r, r * 0.5, 0, 0, 7); cx.stroke(); cx.restore();
  }
  if (G.tutPrompt > 0 && th && !th.heavy) {
    cx.font = '900 13px "Noto Sans JP",sans-serif'; cx.textAlign = 'center';
    cx.lineWidth = 3; cx.strokeStyle = 'rgba(30,25,60,.85)';
    cx.strokeText(tr('今だ！BLADE'), p.x, p.y - 62 * k); cx.fillStyle = '#ffe66b'; cx.fillText(tr('今だ！BLADE'), p.x, p.y - 62 * k);
  }
}
// 光の刃の斬撃：太くやわらかい光 → 中くらいの光 → 白い芯、の3層を重ねる
function slashFx(p, k) {
  const C = COMBO[p.step];
  const kk = p.finisher ? 1 : 1 - p.slash / p.slashMax;
  const arc = p.finisher ? 1.3 : C.spin ? Math.PI : C.arc;
  let a0 = p.face - arc * (C.dir || 1), a1 = p.face + arc * (C.dir || 1);
  if (C.spin && !p.finisher) { a0 = p.face + Math.PI; a1 = p.face + Math.PI * 3; }
  const cur = lerp(a0, a1, Math.min(1, kk * (C.spin ? 1.6 : 2.2)));
  const tail = lerp(a0, cur, Math.max(0, (kk - 0.35) * 1.4));
  const rad = (p.finisher ? 60 : C.spin ? 56 : 46) * k;
  const lo = Math.min(tail, cur), hi = Math.max(tail, cur);
  if (hi - lo < 0.02) return;
  cx.save(); cx.translate(p.x, p.y - 20 * k); cx.scale(1, 0.62);
  cx.lineCap = 'round';
  const parry = p.parried;   // はじいた振りだけ金色に
  const layers = [[24, parry ? 'rgba(255,170,60,.22)' : 'rgba(40,120,255,.22)'], [12, parry ? 'rgba(255,190,70,.6)' : 'rgba(30,160,255,.6)'], [5, parry ? 'rgba(255,240,170,.95)' : 'rgba(150,235,255,.95)'], [1.8, '#ffffff']];
  cx.shadowColor = parry ? '#ffb030' : '#2a8cff'; cx.shadowBlur = 12;
  for (const [w, c] of layers) { cx.strokeStyle = c; cx.lineWidth = w * k; cx.beginPath(); cx.arc(0, 0, rad, lo, hi); cx.stroke(); }
  // 刃先の光の粒
  for (let i = 0; i < 3; i++) {
    const a = cur + rr(-0.15, 0.15), rr2 = rad + rr(-6, 6);
    cx.fillStyle = 'rgba(60,170,255,.95)'; cx.beginPath(); cx.arc(Math.cos(a) * rr2, Math.sin(a) * rr2, rr(0.8, 2), 0, 7); cx.fill();
  }
  cx.restore();
}
function drawRiko(r) {
  const k = persp(r.x, r.y);
  const moving = r.walk && Math.abs(Math.sin(r.walk)) > 0.01;
  const hop = Math.abs(Math.sin(r.walk)) * 3 + r.hop * 5;
  const side = Math.abs(Math.cos(r.face)) > 0.75 && moving;
  sprite(side ? IMG.rikoSide : IMG.rikoFront, r.x, r.y - hop, 26 * k, side && Math.cos(r.face) < 0, { sq: Math.sin(r.walk * 2) * 0.04 });
  if (r.eye > 0) { cx.save(); cx.globalCompositeOperation = 'lighter'; cx.fillStyle = 'rgba(255,30,60,.7)'; cx.beginPath(); cx.arc(r.x - 3 * k, r.y - hop - 17 * k, 2 * k, 0, 7); cx.arc(r.x + 3 * k, r.y - hop - 17 * k, 2 * k, 0, 7); cx.fill(); cx.restore(); }
}
function bars(e, y) {
  if (e.hp >= e.maxhp && e.post <= 0) return;
  const w = 30, x = e.x - w / 2;
  cx.fillStyle = 'rgba(30,25,50,.6)'; cx.fillRect(x - 0.5, y - 0.5, w + 1, 5);
  cx.fillStyle = '#ff4d62'; cx.fillRect(x, y, w * Math.max(0, e.hp / e.maxhp), 2.2);
  cx.fillStyle = e.broken > 0 ? '#fff2a8' : '#ffb35a'; cx.fillRect(x, y + 2.8, w * (e.post / e.maxpost), 1.4);
}
function marks(e, y) {
  cx.textAlign = 'center';
  if (e.st === 'windup') {
    const heavy = e.atk === 'heavy', s = 1 + 0.15 * Math.sin(G.t * 30);
    cx.save(); cx.translate(e.x, y); cx.scale(s, s);
    cx.font = '900 14px "Noto Sans JP",sans-serif'; cx.lineWidth = 3; cx.strokeStyle = 'rgba(30,20,40,.8)';
    cx.strokeText(heavy ? '危' : '!', 0, 0); cx.fillStyle = heavy ? '#ff2a4a' : '#ffd84a'; cx.fillText(heavy ? '危' : '!', 0, 0); cx.restore();
  }
  if (e.broken > 0) {
    cx.save(); cx.font = '900 10px "Noto Sans JP",sans-serif'; cx.fillStyle = '#fff2a8'; cx.shadowColor = '#ffb000'; cx.shadowBlur = 8;
    cx.fillText(tr('とどめ'), e.x, y); cx.globalCompositeOperation = 'lighter';
    cx.strokeStyle = `rgba(255,230,140,${0.5 + 0.4 * Math.sin(G.t * 10)})`; cx.lineWidth = 1.5;
    cx.beginPath(); cx.ellipse(e.x, e.y, 22, 9, 0, 0, 7); cx.stroke(); cx.restore();
  }
}
function drawDrone(e) {
  const k = persp(e.x, e.y), z = (30 + Math.sin(e.bob) * 3) * k;
  cx.globalAlpha = e.spawnT > 0 ? 1 - e.spawnT / 0.6 : 1;
  const tilt = e.broken > 0 ? Math.sin(G.t * 12) * 0.3 : Math.sin(e.bob * 0.7) * 0.05;
  sprite(IMG.drone, e.x, e.y - z + 8 * k, 16 * k, false, { rot: tilt, white: e.hurt > 0 ? 0.7 : 0, whiteImg: IMG.droneW });
  // 赤い目の光
  cx.save(); cx.globalCompositeOperation = 'lighter';
  const er = (e.st === 'charge' ? 7 : 4) * k;
  const g = cx.createRadialGradient(e.x, e.y - z, 0, e.x, e.y - z, er * 2.4);
  g.addColorStop(0, 'rgba(255,90,110,.9)'); g.addColorStop(1, 'rgba(255,30,60,0)');
  cx.fillStyle = g; cx.beginPath(); cx.arc(e.x, e.y - z, er * 2.4, 0, 7); cx.fill(); cx.restore();
  cx.globalAlpha = 1;
  bars(e, e.y - z - 14 * k); marks(e, e.y - z - 18 * k);
}
function drawDroid(e) {
  const k = persp(e.x, e.y), fx = Math.cos(e.face);
  cx.globalAlpha = e.spawnT > 0 ? 1 - e.spawnT / 0.6 : 1;
  const lean = e.st === 'windup' ? -fx * 0.12 : e.st === 'strike' || e.st === 'lunge' ? fx * 0.18 : e.broken > 0 ? Math.sin(G.t * 9) * 0.08 : 0;
  const legH = 14 * k, bodyH = 54 * k;
  // 脚（設定画は太ももまでなので、すねから下を描き足す）
  const sw = Math.sin(e.walk) * 3 * k;
  cx.lineCap = 'round';
  for (const [dx, o] of [[-4 * k, sw], [4 * k, -sw]]) {
    cx.strokeStyle = '#2a2d36'; cx.lineWidth = 4.2 * k; cx.beginPath(); cx.moveTo(e.x + dx, e.y - legH - 1); cx.lineTo(e.x + dx + o * 0.4, e.y - 1); cx.stroke();
    cx.strokeStyle = '#eef1f5'; cx.lineWidth = 2.6 * k; cx.beginPath(); cx.moveTo(e.x + dx, e.y - legH - 1); cx.lineTo(e.x + dx + o * 0.3, e.y - legH * 0.35); cx.stroke();
  }
  sprite(IMG.droid, e.x, e.y - legH + 2 * k, bodyH, fx < 0, { rot: lean, white: e.hurt > 0 ? 0.7 : 0, whiteImg: IMG.droidW });
  // 攻撃の構え：腕の刃が光る
  if (e.st === 'windup' || e.st === 'strike' || e.st === 'lunge') {
    cx.save(); cx.globalCompositeOperation = 'lighter';
    const col = e.atk === 'heavy' ? '255,40,70' : '255,220,120';
    const g = cx.createRadialGradient(e.x, e.y - 35 * k, 0, e.x, e.y - 35 * k, 34 * k);
    g.addColorStop(0, `rgba(${col},.35)`); g.addColorStop(1, `rgba(${col},0)`);
    cx.fillStyle = g; cx.beginPath(); cx.arc(e.x, e.y - 35 * k, 34 * k, 0, 7); cx.fill(); cx.restore();
  }
  cx.globalAlpha = 1;
  bars(e, e.y - legH - bodyH - 6 * k); marks(e, e.y - legH - bodyH - 10 * k);
}
function drawShots() {
  cx.save(); cx.lineCap = 'round';
  for (const s of G.shots) {
    const tl = s.from === 'pl' ? 0.03 : 0.05, z = 20;
    cx.shadowColor = s.col; cx.shadowBlur = 8;
    for (const [w, a] of [[s.r * 2.6, 0.25], [s.r * 1.3, 0.85], [s.r * 0.45, 1]]) {
      cx.strokeStyle = a === 1 ? `rgba(255,255,255,${a})` : hexA(s.col, a); cx.lineWidth = w;
      cx.beginPath(); cx.moveTo(s.x - s.vx * tl, s.y - s.vy * tl - z); cx.lineTo(s.x, s.y - z); cx.stroke();
    }
  }
  cx.restore();
}
// 明るい背景でも見えるよう、火花は濃い色に置きかえる
const SPARK = { '#ffffff': '#3a8cff', '#fff6c8': '#ff9a1a', '#fff2a8': '#ff9a1a', '#ffe9a0': '#ff8a1a', '#ff7a5a': '#ff3a3a', '#ff5a6a': '#ff2040' };
function hexA(h, a) { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16},${n >> 8 & 255},${n & 255},${a})`; }
function drawFx() {
  cx.save();
  for (const f of G.fx) {
    const a = Math.max(0, f.t / f.life);
    if (f.k === 'spark') { cx.strokeStyle = hexA(SPARK[f.col] || f.col, a); cx.lineWidth = 1.6; cx.beginPath(); cx.moveTo(f.x, f.y - 14); cx.lineTo(f.x - f.vx * 0.035, f.y - 14 - f.vy * 0.035); cx.stroke(); }
    else if (f.k === 'ring') { cx.strokeStyle = hexA(SPARK[f.col] || f.col, a * 0.9); cx.lineWidth = 2.5 * a + 0.5; const r = f.r * (1 - a) + 4; cx.beginPath(); cx.ellipse(f.x, f.y - 8, r, r * 0.55, 0, 0, 7); cx.stroke(); }
    else if (f.k === 'arc') { cx.strokeStyle = `rgba(255,80,100,${a * 0.8})`; cx.lineWidth = 5; cx.save(); cx.translate(f.x, f.y - 22); cx.scale(1, 0.62); cx.beginPath(); cx.arc(0, 0, 42, f.face - 1, f.face + 1); cx.stroke(); cx.restore(); }
    else if (f.k === 'dust') { cx.fillStyle = `rgba(200,200,240,${a * 0.25})`; cx.beginPath(); cx.arc(f.x, f.y, 5 * (1.4 - a), 0, 7); cx.fill(); }
    else if (f.k === 'heal') { cx.fillStyle = `rgba(160,255,200,${a})`; cx.fillRect(f.x - 1, f.y - 26, 2, 2); }
  }
  cx.restore();
}

// ---------- 画面の表示 ----------
const hpFill = document.getElementById('hpFill');
function hud() {
  hpFill.style.width = Math.max(0, G.pl.hp / P.hp * 100) + '%';
  hpFill.classList.toggle('low', G.pl.hp < P.hp * 0.35);
}

// ---------- 開始 ----------
bindStick(document.getElementById('stickZone'), document.getElementById('knobBase'), document.getElementById('knob'));
bindTouchButton(document.getElementById('bBlade'), 'blade');
bindTouchButton(document.getElementById('bDash'), 'dash');
addEventListener('pointerdown', unlockAudio, { once: true });
addEventListener('keydown', unlockAudio, { once: true });

Promise.all([load('bg', 'img/bg.jpg'), load('leoFront', 'img/leo_front.png'), load('leoSide', 'img/leo_side.png'),
  load('rikoFront', 'img/riko_front.png'), load('rikoSide', 'img/riko_side.png'), load('drone', 'img/drone.png'), load('droid', 'img/droid.png')]).then(() => {
  IMG.leoS = silhouette(IMG.leoFront, '#3a2f70'); IMG.rikoS = silhouette(IMG.rikoFront, '#3a2f70'); IMG.droidS = silhouette(IMG.droid, '#3a2f70');
  IMG.leoG = silhouette(IMG.leoFront, '#5fc8ff'); IMG.droidG = silhouette(IMG.droid, '#ff3050');
  IMG.droneW = silhouette(IMG.drone, '#ffffff'); IMG.droidW = silhouette(IMG.droid, '#ffffff');
  newGame();
  G.pl.x = 170; G.pl.y = 290; G.pl.face = -0.2; G.riko.x = 140; G.riko.y = 300;
  G.checkX = 170; G.checkY = 290;
  resize();
  camX = 0; camY = 140;
  document.getElementById('loading').hidden = true;
  let last = performance.now();
  const frame = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    update(dt);
    WORLD.walk(G.riko);
    for (const e of G.enemies) WORLD.walk(e);
    document.body.classList.toggle('key', IN.device === 'key');
    draw(dt);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
});
Object.assign(EN, { '見た目のテスト': 'Look test', '今だ！BLADE': 'NOW! BLADE', 'とどめ': 'FINISH' });
