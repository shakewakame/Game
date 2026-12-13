// 縦画面・片手操作の試作：斜め上から見下ろす描画（遠近法で立体っぽく見せる。本物の3Dにする前の段階）
// ゲームの中身（当たり判定・操作）は真上から見た2Dのまま。描くときだけ、斜め上のカメラから見た位置に直す
// oh_draw.js の後に読む（キャンバスと画面の大きさは oh_draw.js のものを使う）
'use strict';

// カメラ：レオを、斜め上・うしろから見下ろす
const CAM = { x: 0, y: 0, D: 720, cos: 0, sin: 1, F: 1, cx: 0, cy: 0 };
const CAM_SCREEN_Y = 0.6;    // レオが映る高さ（画面の上から）。前方（上）を広く見せる

function camSetup() {
  const phi = clamp(GCFG.cam || 55, 30, 85) * Math.PI / 180;   // 地面からの見下ろす角度
  CAM.cos = Math.cos(phi); CAM.sin = Math.sin(phi);
  CAM.F = OS * CAM.D * clamp(GCFG.zoom || 1.3, 0.7, 2); CAM.cx = OW / 2; CAM.cy = OH * CAM_SCREEN_Y;
}
// ゲーム内の位置（x, y：地面、z：高さ）→ 画面の位置と、その場所での拡大率 s
function P3(x, y, z = 0) {
  const ry = (y - CAM.y) - CAM.D * CAM.cos, rz = z - CAM.D * CAM.sin;
  const yc = -ry * CAM.sin + rz * CAM.cos, zc = -ry * CAM.cos - rz * CAM.sin;
  const s = CAM.F / Math.max(40, zc);
  return { x: CAM.cx + (x - CAM.x) * s, y: CAM.cy - yc * s, s };
}
// 地面の上の図形（円・扇・線）を、点を並べて描く
function pathCircle(c, x, y, z, r, a0 = 0, a1 = Math.PI * 2, center = false) {
  c.beginPath();
  if (center) { const o = P3(x, y, z); c.moveTo(o.x, o.y); }
  const n = Math.max(8, Math.ceil(Math.abs(a1 - a0) / 0.2));
  for (let i = 0; i <= n; i++) {
    const a = a0 + (a1 - a0) * i / n, q = P3(x + Math.cos(a) * r, y + Math.sin(a) * r, z);
    (i || center) ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y);
  }
  if (center) c.closePath();
}
function line3(c, a, b) { const p = P3(...a), q = P3(...b); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
function shadow(c, x, y, r, a = 0.25) { c.fillStyle = `rgba(20,26,40,${a})`; pathCircle(c, x, y, 0, r); c.fill(); }

function ohDraw3() {
  const c = octx, p = H.pl;
  camSetup();
  CAM.x = lerp(CAM.x, p.x, 0.15); CAM.y = lerp(CAM.y, p.y, 0.15);
  c.setTransform(ODPR, 0, 0, ODPR, 0, 0);
  // 空（アリーナの奥）
  const sky = c.createLinearGradient(0, 0, 0, OH * 0.5);
  sky.addColorStop(0, '#2a1a2e'); sky.addColorStop(1, '#4a2a3a');
  c.fillStyle = sky; c.fillRect(0, 0, OW, OH);
  c.save();
  c.translate((Math.random() - .5) * H.shake, (Math.random() - .5) * H.shake);

  // 床
  const yA = Math.max(0, CAM.y - 1500), yB = Math.min(ARENA.h, CAM.y + 700);
  const xA = Math.max(0, CAM.x - 900), xB = Math.min(ARENA.w, CAM.x + 900);
  const fl = [P3(xA, yA), P3(xB, yA), P3(xB, yB), P3(xA, yB)];
  c.fillStyle = '#d6dbe4'; c.beginPath(); fl.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(60,70,90,.13)'; c.lineWidth = 1;
  for (let x = Math.ceil(xA / 80) * 80; x <= xB; x += 80) line3(c, [x, yA], [x, yB]);
  for (let y = Math.ceil(yA / 80) * 80; y <= yB; y += 80) line3(c, [xA, y], [xB, y]);
  // 光る床のライン（遠近感の手がかり）
  c.strokeStyle = 'rgba(80,200,255,.35)'; c.lineWidth = 2;
  for (let x = 100; x < ARENA.w; x += 400) if (x > xA && x < xB) line3(c, [x, yA], [x, yB]);

  // 壁：奥と左右（白いセラミックの壁）
  const WH = 70;
  const wall = (a, b, col) => {
    const q = [P3(a[0], a[1], 0), P3(b[0], b[1], 0), P3(b[0], b[1], WH), P3(a[0], a[1], WH)];
    c.fillStyle = col; c.beginPath(); q.forEach((v, i) => i ? c.lineTo(v.x, v.y) : c.moveTo(v.x, v.y)); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(255,60,80,.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(q[3].x, q[3].y); c.lineTo(q[2].x, q[2].y); c.stroke();
  };
  if (yA <= 0) wall([xA, 0], [xB, 0], '#eef1f6');
  if (xA <= 0) wall([0, yA], [0, yB], '#c9cfda');
  if (xB >= ARENA.w) wall([ARENA.w, yA], [ARENA.w, yB], '#c9cfda');

  // 地面の上のもの：お茶・敵の予告
  for (const f of H.fx) {
    if (f.k !== 'tea') continue;
    shadow(c, f.x, f.y, 8, 0.2);
    const q = P3(f.x, f.y, 6); c.globalAlpha = Math.min(1, f.t);
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(q.x, q.y, 7 * q.s, 6 * q.s, 0, 0, 7); c.fill();
    c.fillStyle = '#7fc89a'; c.beginPath(); c.ellipse(q.x, q.y - 2 * q.s, 5 * q.s, 2.5 * q.s, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  for (const e of H.enemies) {
    if (e.kind === 'droid' && e.st === 'windup') {
      const k = 1 - e.t / (e.counter ? FOE.droid.counter : FOE.droid.windup);
      c.fillStyle = `rgba(255,40,60,${0.14 + k * 0.28})`;
      pathCircle(c, e.x, e.y, 0, FOE.droid.reach + 10, e.face - 1.0, e.face + 1.0, true); c.fill();
    }
    if (e.kind === 'drone' && e.st === 'charge') {
      const k = 1 - e.t / FOE.drone.charge, z = 26;
      c.strokeStyle = `rgba(255,40,60,${0.2 + k * 0.55})`; c.lineWidth = 1 + k * 3; c.setLineDash([10, 8]);
      line3(c, [e.x, e.y, z], [e.x + Math.cos(e.face) * 420, e.y + Math.sin(e.face) * 420, z]); c.setLineDash([]);
    }
  }
  // 足もとの輪（回避の準備・切り替え）
  if (!p.dead && p.dodgeCd > 0) {
    c.strokeStyle = 'rgba(111,216,255,.7)'; c.lineWidth = 2.5;
    pathCircle(c, p.x, p.y, 0, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.dodgeCd / (DODGE.cool + DODGE.time))); c.stroke();
  }
  if (p.swapT > 0) {
    c.globalAlpha = p.swapT / 0.5; c.strokeStyle = p.weapon === 'blade' ? '#7fe8ff' : '#ffd36b'; c.lineWidth = 3;
    pathCircle(c, p.x, p.y, 0, 26 + (0.5 - p.swapT) * 40); c.stroke(); c.globalAlpha = 1;
  }
  for (const f of H.fx) if (f.k === 'ring') { const a = f.t / f.life; c.globalAlpha = a; c.strokeStyle = '#ffb08a'; c.lineWidth = 3; pathCircle(c, f.x, f.y, 0, f.r * (1 - a) + 6); c.stroke(); c.globalAlpha = 1; }

  // 立っているもの：奥から順に描く
  const ents = [];
  for (let gx = 200; gx < ARENA.w; gx += 400) for (let gy = 240; gy < ARENA.h; gy += 480) if (gy > yA - 50 && gy < yB + 50 && gx > xA - 50 && gx < xB + 50) ents.push({ y: gy, d: () => drawPlanter(c, gx, gy) });
  for (const e of H.enemies) ents.push({ y: e.y, d: () => e.kind === 'drone' ? drone3(c, e) : droid3(c, e) });
  for (const f of H.fx) if (f.k === 'ghost') ents.push({ y: f.y, d: () => { const a = f.t / f.life * 0.35, b = P3(f.x, f.y, 2), t = P3(f.x, f.y, 34); c.globalAlpha = a; c.fillStyle = '#6fd8ff'; c.beginPath(); c.ellipse(b.x, (b.y + t.y) / 2, 12 * b.s, (b.y - t.y) / 2 + 6 * b.s, 0, 0, 7); c.fill(); c.globalAlpha = 1; } });
  if (!p.dead) ents.push({ y: p.y, d: () => leo3(c, p) });
  ents.sort((a, b) => a.y - b.y);
  for (const n of ents) n.d();

  // 弾（宙に浮いている）
  for (const s of H.shots) {
    const pl = s.from === 'pl', z = pl ? 16 : 22, tl = pl ? 0.025 : 0.035, col = pl ? '#7fe8ff' : '#ff3b4e';
    c.strokeStyle = 'rgba(20,26,40,.18)'; c.lineWidth = 3; line3(c, [s.x - s.vx * tl, s.y - s.vy * tl, 0], [s.x, s.y, 0]);
    c.save(); c.shadowColor = col; c.shadowBlur = 10; c.strokeStyle = col; c.lineCap = 'round';
    const q = P3(s.x, s.y, z); c.lineWidth = (pl ? 3 : 7) * q.s;
    line3(c, [s.x - s.vx * tl, s.y - s.vy * tl, z], [s.x, s.y, z]);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x, q.y, (pl ? 1.5 : 3) * q.s, 0, 7); c.fill(); c.restore();
  }
  // 演出
  for (const f of H.fx) {
    const a = Math.max(0, f.t / f.life);
    if (f.k === 'spark') {
      const q = P3(f.x, f.y, 18), r = P3(f.x - f.vx * 0.03, f.y - f.vy * 0.03, 18);
      c.globalAlpha = a; c.strokeStyle = f.col; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(r.x, r.y); c.stroke();
    } else if (f.k === 'slash') {
      c.globalAlpha = a; c.strokeStyle = '#bff6ff'; c.shadowColor = '#5fe0ff'; c.shadowBlur = 14; c.lineWidth = (7 * a + 2) * P3(f.x, f.y).s;
      const A = WEAPON.blade.arc;
      pathCircle(c, f.x, f.y, 16, WEAPON.blade.range - 18, f.a - A, f.a - A + A * 2 * Math.min(1, (1 - a) * 1.6 + 0.2)); c.stroke(); c.shadowBlur = 0;
    } else if (f.k === 'arc') {
      c.globalAlpha = a; c.strokeStyle = '#ff4b5a'; c.lineWidth = 6; pathCircle(c, f.x, f.y, 18, FOE.droid.reach, f.a - 1, f.a + 1); c.stroke();
    }
    c.globalAlpha = 1;
  }
  // エデンの構えの名前・HPの棒
  const T = OH_TYPES[OEDEN.state];
  c.textAlign = 'center';
  for (const e of H.enemies) {
    if (e.spawnT > 0) continue;
    const top = e.kind === 'drone' ? 48 : 62, q = P3(e.x, e.y, top);
    if (e.hp < e.maxhp) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(q.x - 15, q.y, 30, 4); c.fillStyle = '#ff5a6a'; c.fillRect(q.x - 15, q.y, 30 * Math.max(0, e.hp / e.maxhp), 4); }
    if (e.kind === 'droid' && e.st === 'windup') { c.font = '900 16px sans-serif'; c.fillStyle = '#ffd23b'; c.fillText('!', q.x, q.y - 18); }
    if (T) { c.font = '900 11px "Hiragino Sans","Noto Sans JP",sans-serif'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,10,20,.8)'; c.strokeText(tr(T.foe), q.x, q.y - 4); c.fillStyle = '#ff8a96'; c.fillText(tr(T.foe), q.x, q.y - 4); }
  }
  // ダメージの数字
  for (const d of H.dmgs) { const v = P3(d.x, d.y, d.kind === 'pl' ? 40 : 34); drawDmg(c, d, v.x, v.y); }
  // 文字のポップ
  for (const q of H.pops) {
    const v = P3(q.x, q.y, 44);
    c.globalAlpha = Math.min(1, q.t / q.life * 2);
    c.font = '900 17px "Hiragino Sans","Noto Sans JP",sans-serif'; c.lineWidth = 4; c.strokeStyle = 'rgba(10,10,20,.85)';
    c.strokeText(q.text, v.x, v.y); c.fillStyle = q.col; c.fillText(q.text, v.x, v.y);
  }
  c.globalAlpha = 1;
  c.restore();

  if (H.slow > 0) { c.fillStyle = 'rgba(60,140,255,.13)'; c.fillRect(0, 0, OW, OH); }
  if (H.flash > 0) { c.fillStyle = `rgba(255,60,80,${H.flash * 0.3})`; c.fillRect(0, 0, OW, OH); }
  // 指のスティック（画面の座標）
  const t = GES.touch;
  if (t) {
    c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 2; c.beginPath(); c.arc(t.ox, t.oy, GCFG.stickR, 0, 7); c.stroke();
    const dx = t.cx - t.ox, dy = t.cy - t.oy, d = Math.hypot(dx, dy), k = d > GCFG.stickR ? GCFG.stickR / d : 1;
    c.fillStyle = 'rgba(255,255,255,.4)'; c.beginPath(); c.arc(t.ox + dx * k, t.oy + dy * k, 20, 0, 7); c.fill();
  }
}

// 植えこみ（円柱の鉢と木）
function drawPlanter(c, x, y) {
  shadow(c, x + 6, y + 6, 36, 0.18);
  const b = P3(x, y, 0), t = P3(x, y, 14);
  c.fillStyle = '#b9c0cc'; c.beginPath(); c.ellipse(b.x, b.y, 34 * b.s, 34 * b.s * CAM.sin, 0, 0, Math.PI); c.fill();
  c.fillRect(b.x - 34 * b.s, t.y, 68 * b.s, b.y - t.y);
  c.fillStyle = '#eef1f6'; c.beginPath(); c.ellipse(t.x, t.y, 34 * t.s, 34 * t.s * CAM.sin, 0, 0, 7); c.fill();
  c.fillStyle = '#7f9e8a'; c.beginPath(); c.ellipse(t.x, t.y, 27 * t.s, 27 * t.s * CAM.sin, 0, 0, 7); c.fill();
  // 細い木
  const k = P3(x, y, 60);
  c.strokeStyle = '#8a7a6a'; c.lineWidth = 3 * t.s; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(k.x, k.y); c.stroke();
  c.fillStyle = 'rgba(120,170,140,.92)'; c.beginPath(); c.ellipse(k.x, k.y, 24 * k.s, 20 * k.s, 0, 0, 7); c.fill();
  c.fillStyle = 'rgba(170,215,185,.9)'; c.beginPath(); c.ellipse(k.x - 6 * k.s, k.y - 6 * k.s, 12 * k.s, 9 * k.s, 0, 0, 7); c.fill();
}

// レオ：青い外套の小柄な体、黒髪の大きな頭（デフォルメ）
function leo3(c, p) {
  const blink = p.inv > 0 && p.dodge <= 0 && Math.floor(H.t * 20) % 2;
  c.globalAlpha = blink ? 0.5 : 1;
  shadow(c, p.x, p.y, 13);
  const f = p.face, fx = Math.cos(f), fy = Math.sin(f);
  const hand = [p.x + Math.cos(f + 0.9) * 9, p.y + Math.sin(f + 0.9) * 9, 16];
  const weapon = () => {
    if (p.weapon === 'blade') {
      const a = p.swing > 0 ? p.swingFace + (0.18 - p.swing) / 0.18 * 2 - 1 : f + 0.6;
      c.save(); c.strokeStyle = '#8ff0ff'; c.shadowColor = '#3fd8ff'; c.shadowBlur = 10; c.lineCap = 'round'; c.lineWidth = 4 * P3(...hand).s;
      line3(c, hand, [hand[0] + Math.cos(a) * 30, hand[1] + Math.sin(a) * 30, 18]); c.restore();
    } else {
      c.strokeStyle = '#2a2f3a'; c.lineCap = 'round'; c.lineWidth = 5 * P3(...hand).s;
      const m = [hand[0] + fx * 15, hand[1] + fy * 15, 17]; line3(c, hand, m);
      const q = P3(...m); c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(q.x, q.y, 2 * q.s, 0, 7); c.fill();
    }
  };
  if (fy < 0) weapon();   // 奥を向いているときは、武器が体の向こう側
  // 体
  const b = P3(p.x, p.y, 0), t = P3(p.x, p.y, 24), w = 10 * b.s;
  c.fillStyle = '#25304a'; c.fillRect(b.x - w * 0.6, (b.y + t.y) / 2, w * 0.45, (b.y - t.y) / 2); c.fillRect(b.x + w * 0.15, (b.y + t.y) / 2, w * 0.45, (b.y - t.y) / 2);
  c.fillStyle = '#2f5fae'; c.beginPath(); c.moveTo(t.x - w * 0.8, t.y); c.lineTo(t.x + w * 0.8, t.y); c.lineTo(b.x + w * 1.1, b.y - 6 * b.s); c.lineTo(b.x - w * 1.1, b.y - 6 * b.s); c.closePath(); c.fill();
  c.strokeStyle = '#c9a24a'; c.lineWidth = 1.5 * b.s; c.beginPath(); c.moveTo(b.x - w * 1.1, b.y - 6 * b.s); c.lineTo(b.x + w * 1.1, b.y - 6 * b.s); c.stroke();
  // 頭
  const h = P3(p.x, p.y, 34), r = 11 * h.s;
  c.fillStyle = '#1d2230'; c.beginPath(); c.arc(h.x, h.y, r, 0, 7); c.fill();
  if (fy > -0.35) {
    const cx = h.x + fx * r * 0.3, cy = h.y + r * 0.3;
    c.fillStyle = '#f3dccb'; c.beginPath(); c.ellipse(cx, cy, r * 0.7 * (1 - Math.abs(fx) * 0.25), r * 0.55, 0, 0, 7); c.fill();
    c.fillStyle = '#1d2230'; c.beginPath(); c.ellipse(h.x + fx * r * 0.2, h.y - r * 0.12, r * 0.85, r * 0.42, 0, 0, 7); c.fill();   // 前髪
    c.fillStyle = '#2a3550';
    for (const sx of [-1, 1]) { const ex = cx + sx * r * 0.28 + fx * r * 0.1; if (Math.abs(fx) < 0.7 || sx === Math.sign(fx)) { c.beginPath(); c.ellipse(ex, cy + r * 0.08, r * 0.1, r * 0.15, 0, 0, 7); c.fill(); } }
  }
  if (fy >= 0) weapon();
  c.globalAlpha = 1;
}
// ドローン：宙に浮く白い円盤、赤い眼
function drone3(c, e) {
  const z = 30 + Math.sin(e.bob) * 3;
  if (e.spawnT > 0) c.globalAlpha = 1 - e.spawnT / 0.5;
  shadow(c, e.x, e.y, 11, 0.2);
  const q = P3(e.x, e.y, z), s = q.s;
  c.fillStyle = '#9aa2b2'; c.beginPath(); c.ellipse(q.x, q.y + 3 * s, 17 * s, 7 * s, 0, 0, 7); c.fill();
  c.fillStyle = e.hurt > 0 ? '#fff' : '#eef1f6'; c.strokeStyle = '#1a1d25'; c.lineWidth = 1;
  c.beginPath(); c.ellipse(q.x, q.y, 17 * s, 8 * s, 0, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#23262e'; c.beginPath(); c.ellipse(q.x, q.y - 1 * s, 7 * s, 4 * s, 0, 0, 7); c.fill();
  const eye = P3(e.x + Math.cos(e.face) * 8, e.y + Math.sin(e.face) * 8, z + 1);
  c.save(); c.fillStyle = e.st === 'charge' ? '#ff8090' : '#ff2240'; c.shadowColor = '#ff2240'; c.shadowBlur = e.st === 'charge' ? 16 : 7;
  c.beginPath(); c.arc(eye.x, eye.y, (e.st === 'charge' ? 3.6 : 2.6) * s, 0, 7); c.fill(); c.restore();
  c.globalAlpha = 1;
}
// ドロイド：細い脚、白い胴、刃の腕、赤い細い目
function droid3(c, e) {
  if (e.spawnT > 0) c.globalAlpha = 1 - e.spawnT / 0.5;
  shadow(c, e.x, e.y, 14);
  const f = e.face, fx = Math.cos(f), fy = Math.sin(f);
  const hot = e.st === 'windup' || e.st === 'strike';
  const aa = f + (e.st === 'windup' ? -1.2 : e.st === 'strike' ? 0.8 : 0.5);
  const sh = [e.x + Math.cos(f + 1.3) * 9, e.y + Math.sin(f + 1.3) * 9, 32];
  const arm = () => {
    c.save(); c.lineCap = 'round';
    c.strokeStyle = '#d8dce4'; c.lineWidth = 3.5 * P3(...sh).s;
    const el = [sh[0] + Math.cos(aa) * 10, sh[1] + Math.sin(aa) * 10, 26]; line3(c, sh, el);
    c.strokeStyle = hot ? '#ff3b4e' : '#2a2d36'; c.lineWidth = 2.5 * P3(...sh).s; if (hot) { c.shadowColor = '#ff3b4e'; c.shadowBlur = 8; }
    line3(c, el, [el[0] + Math.cos(aa) * 18, el[1] + Math.sin(aa) * 18, 24]); c.restore();
  };
  if (fy < 0) arm();
  const b = P3(e.x, e.y, 0), m = P3(e.x, e.y, 14), t = P3(e.x, e.y, 38), s = b.s;
  c.strokeStyle = '#e8ebf0'; c.lineWidth = 3.5 * s;
  c.beginPath(); c.moveTo(b.x - 4 * s, b.y - 1 * s); c.lineTo(m.x - 4 * s, m.y); c.moveTo(b.x + 4 * s, b.y - 1 * s); c.lineTo(m.x + 4 * s, m.y); c.stroke();
  c.fillStyle = e.hurt > 0 ? '#fff' : '#eef1f5'; c.strokeStyle = '#1a1d25'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(t.x - 10 * s, t.y); c.lineTo(t.x + 10 * s, t.y); c.lineTo(m.x + 7 * s, m.y); c.lineTo(m.x - 7 * s, m.y); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#22252d'; c.beginPath(); c.moveTo(t.x - 4 * s, t.y + 4 * s); c.lineTo(t.x + 4 * s, t.y + 4 * s); c.lineTo(m.x + 3 * s, m.y - 2 * s); c.lineTo(m.x - 3 * s, m.y - 2 * s); c.closePath(); c.fill();
  const h = P3(e.x, e.y, 46);
  c.fillStyle = e.hurt > 0 ? '#fff' : '#f3f5f8'; c.beginPath(); c.ellipse(h.x, h.y, 7.5 * s, 8.5 * s, 0, 0, 7); c.fill(); c.stroke();
  if (fy > -0.5) { c.save(); c.fillStyle = '#ff2240'; c.shadowColor = '#ff2240'; c.shadowBlur = 10; c.fillRect(h.x - 5 * s + fx * 2.5 * s, h.y - 1 * s, 10 * s * (1 - Math.abs(fx) * 0.4), 2.4 * s); c.restore(); }
  if (fy >= 0) arm();
  // 障壁（レーザー型への対策）：体の前に立つ光の弧
  if (OEDEN.is('laser') && e.spawnT <= 0) {
    c.strokeStyle = 'rgba(160,220,255,.85)'; c.lineWidth = 2.5;
    for (const z of [6, 22, 38]) { pathCircle(c, e.x, e.y, z, e.r + 9, f - 1.1, f + 1.1); c.stroke(); }
  }
  c.globalAlpha = 1;
}
