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
  const sx = (Math.random() - .5) * H.shake, sy = (Math.random() - .5) * H.shake;
  const D3 = r3dInit();   // 3D で描けるなら、床・壁・植えこみ・キャラは three.js（oh_3d.js）。この 2D キャンバスは上に重ねる演出だけ
  if (D3) { c.clearRect(0, 0, OW, OH); r3dRender(sx, sy); }
  else {
  // 空（アリーナの奥）
  const sky = c.createLinearGradient(0, 0, 0, OH * 0.5);
  sky.addColorStop(0, '#2a1a2e'); sky.addColorStop(1, '#4a2a3a');
  c.fillStyle = sky; c.fillRect(0, 0, OW, OH);
  }
  c.save();
  c.translate(sx, sy);

  // 床
  const yA = Math.max(0, CAM.y - 1500), yB = Math.min(ARENA.h, CAM.y + 700);
  const xA = Math.max(0, CAM.x - 900), xB = Math.min(ARENA.w, CAM.x + 900);
  if (!D3) {
  const fl = [P3(xA, yA), P3(xB, yA), P3(xB, yB), P3(xA, yB)];
  c.fillStyle = '#d6dbe4'; c.beginPath(); fl.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.fill();
  c.strokeStyle = 'rgba(60,70,90,.13)'; c.lineWidth = 1;
  for (let x = Math.ceil(xA / 80) * 80; x <= xB; x += 80) line3(c, [x, yA], [x, yB]);
  for (let y = Math.ceil(yA / 80) * 80; y <= yB; y += 80) line3(c, [xA, y], [xB, y]);
  // 光る床のライン（遠近感の手がかり）
  c.strokeStyle = 'rgba(80,200,255,.35)'; c.lineWidth = 2;
  for (let x = 100; x < ARENA.w; x += 400) if (x > xA && x < xB) line3(c, [x, yA], [x, yB]);
  lookFloor(c, xA, xB, yA, yB);   // 濡れた床の水たまり（oh_look.js）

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
  }

  // 地面の上のもの：お茶・敵の予告
  for (const f of H.fx) {
    if (f.k === 'part') {   // パーツ：回る六角の部品。水色に光る
      const q = P3(f.x, f.y, 5 + Math.sin(H.t * 5 + f.spin) * 2), r = 7 * q.s, a0 = H.t * 3 + f.spin;
      c.globalAlpha = Math.min(1, f.t / 2) * (f.t < 4 && Math.floor(f.t * 8) % 2 ? 0.4 : 1);
      shadow(c, f.x, f.y, 4, 0.18);
      c.save(); c.shadowColor = '#3fd8ff'; c.shadowBlur = 8; c.fillStyle = '#e8eef6'; c.strokeStyle = '#3a4252'; c.lineWidth = 1;
      c.beginPath(); for (let i = 0; i < 6; i++) { const a = a0 + i * Math.PI / 3; c.lineTo(q.x + Math.cos(a) * r, q.y + Math.sin(a) * r * 0.75); } c.closePath(); c.fill(); c.stroke(); c.restore();
      c.fillStyle = '#6fd8ff'; c.beginPath(); c.arc(q.x, q.y, r * 0.38, 0, 7); c.fill(); c.globalAlpha = 1;
      continue;
    }
    if (f.k !== 'tea') continue;
    shadow(c, f.x, f.y, 8, 0.2);
    const q = P3(f.x, f.y, 6); c.globalAlpha = Math.min(1, f.t);
    c.fillStyle = '#fff'; c.beginPath(); c.ellipse(q.x, q.y, 7 * q.s, 6 * q.s, 0, 0, 7); c.fill();
    c.fillStyle = '#7fc89a'; c.beginPath(); c.ellipse(q.x, q.y - 2 * q.s, 5 * q.s, 2.5 * q.s, 0, 0, 7); c.fill(); c.globalAlpha = 1;
  }
  // 予兆：静かな計器の線（oh_fx.js）。いちばん先に当たる攻撃（focus）だけ詳しく、ほかは薄く
  let focusE = null;
  for (const e of H.enemies) if ((e.st === 'windup' || e.st === 'charge') && e.kind !== 'boss' && (!focusE || e.t < focusE.t)) focusE = e;
  for (const e of H.enemies) {
    if (e.kind === 'boss') { drawTeleBoss(c, e); continue; }
    if (e.kind === 'droid' && e.st === 'windup') drawTeleDroid(c, e, p, e === focusE);
    if (e.kind === 'drone' && e.st === 'charge') drawTeleDrone(c, e, e === focusE);

  }
  // 足もとの輪（回避の準備・切り替え）
  // 回避の準備：たまっているあいだは、暗い輪の上を白銀の線が一周する。たまると輪が光ってひろがり、そのあとは薄い輪が残る
  if (!p.dead) {
    const R = 21, a0 = -Math.PI / 2;
    if (p.dodgeCd > 0) {
      const r = 1 - p.dodgeCd / (p.dodgeMax || DODGE.cool + DODGE.time), a1 = a0 + Math.PI * 2 * r;
      c.strokeStyle = 'rgba(20,28,40,.4)'; c.lineWidth = 4; pathCircle(c, p.x, p.y, 0, R); c.stroke();
      c.strokeStyle = 'rgba(20,28,40,.55)'; c.lineWidth = 4; pathCircle(c, p.x, p.y, 0, R, a0, a1); c.stroke();
      c.strokeStyle = '#f2f5f8'; c.lineWidth = 2; pathCircle(c, p.x, p.y, 0, R, a0, a1); c.stroke();
      const q = P3(p.x + Math.cos(a1) * R, p.y + Math.sin(a1) * R, 0);   // 線の先の小さなひし形
      c.fillStyle = '#ffffff'; c.save(); c.translate(q.x, q.y); c.rotate(Math.PI / 4); c.fillRect(-2.5, -2.5, 5, 5); c.restore();
    } else {
      c.strokeStyle = 'rgba(20,28,40,.25)'; c.lineWidth = 3; pathCircle(c, p.x, p.y, 0, R); c.stroke();
      c.strokeStyle = 'rgba(242,245,248,.55)'; c.lineWidth = 1.2; pathCircle(c, p.x, p.y, 0, R); c.stroke();
    }
    // ラッシュの冷え：外側の細い水色の輪が、時計回りに満ちていく（満ちたらラッシュが出せる）
    if (rushCooling() && H.rush <= 0) {
      const k = 1 - (H.rushNext - H.t) / RUSH.cool;
      c.strokeStyle = 'rgba(20,28,40,.3)'; c.lineWidth = 2.5; pathCircle(c, p.x, p.y, 0, R + 6); c.stroke();
      c.strokeStyle = 'rgba(143,230,255,.85)'; c.lineWidth = 1.4; pathCircle(c, p.x, p.y, 0, R + 6, a0, a0 + Math.PI * 2 * k); c.stroke();
    }
    if (p.readyT > 0) {
      const k = p.readyT / 0.35;
      c.globalAlpha = k; c.strokeStyle = 'rgba(20,28,40,.35)'; c.lineWidth = 3.5; pathCircle(c, p.x, p.y, 0, R + (1 - k) * 14); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.6; pathCircle(c, p.x, p.y, 0, R + (1 - k) * 14); c.stroke(); c.globalAlpha = 1;
    }
  }
  if (p.swapT > 0) {
    c.globalAlpha = p.swapT / 0.5; c.strokeStyle = p.weapon === 'blade' ? '#7fe8ff' : '#ffd36b'; c.lineWidth = 3;
    pathCircle(c, p.x, p.y, 0, 26 + (0.5 - p.swapT) * 40); c.stroke(); c.globalAlpha = 1;
  }
  // ラッシュのため：白銀の輪がレオへ縮み、ためが終わると水色の輪が広がる
  for (const f of H.fx) if (f.k === 'still' || f.k === 'ready') {
    const a = f.t / f.life, still = f.k === 'still', p = H.pl;
    c.globalAlpha = still ? 1 - a * 0.6 : a; c.strokeStyle = still ? '#ecebe8' : '#bfe9ff'; c.lineWidth = still ? 1.5 : 2.5;
    c.shadowColor = c.strokeStyle; c.shadowBlur = 8; pathCircle(c, p.x, p.y, 0, still ? 18 + 80 * a : 18 + 60 * (1 - a)); c.stroke(); c.shadowBlur = 0; c.globalAlpha = 1;
  }
  for (const f of H.fx) if (f.k === 'ring') { const a = f.t / f.life; c.globalAlpha = a; c.strokeStyle = '#ffb08a'; c.lineWidth = 3; pathCircle(c, f.x, f.y, 0, f.r * (1 - a) + 6); c.stroke(); c.globalAlpha = 1; }
  drawFxGround3(c);   // 撃破の輪・取得の輪（oh_fx.js）
  drawEdenGround(c);   // エデン：対策の弧・解析完了の波（oh_fx.js）

  // 立っているもの：奥から順に描く
  const ents = [];
  for (let gx = 200; gx < ARENA.w; gx += 400) for (let gy = 240; gy < ARENA.h; gy += 480) if (gy > yA - 50 && gy < yB + 50 && gx > xA - 50 && gx < xB + 50) ents.push({ y: gy, foot: [gx, gy], r: 22, d: cc => drawPlanter(cc, gx, gy) });
  for (const e of H.enemies) ents.push({ y: e.y, foot: [e.x, e.y], r: e.r, d: cc => e.kind === 'boss' ? boss3(cc, e) : e.kind === 'drone' ? drone3(cc, e) : droid3(cc, e) });
  for (const f of H.fx) if (f.k === 'ghost') ents.push({ y: f.y, d: c => { const a = f.t / f.life * 0.35, b = P3(f.x, f.y, 2), t = P3(f.x, f.y, 46); c.globalAlpha = a; c.fillStyle = '#6fd8ff'; c.beginPath(); c.ellipse(b.x, (b.y + t.y) / 2, 12 * b.s, (b.y - t.y) / 2 + 6 * b.s, 0, 0, 7); c.fill(); c.globalAlpha = 1; } });
  if (!p.dead) ents.push({ y: p.y, foot: [p.x, p.y], r: 13, d: cc => leo3(cc, p) });
  ents.sort((a, b) => a.y - b.y);
  if (D3) { for (const n of ents) if (!n.foot) n.d(c); r3dEyes(c); }   // 3D：キャラは three.js が描くので、残像と目の光だけ
  else {
  lookReflect(c, ents, xA, xB, yA, yB);   // 床への映りこみ（oh_look.js）
  lookAO(c, ents);   // 足もとの陰
  lookEnts(c, ents);   // 立っているもの＋縁の光
  lookFog(c);   // 遠くの霧
  }

  // 弾（宙に浮いている）
  { const p = H.pl, G = p.weapon !== 'blade' && typeof gunOf === 'function' ? gunOf() : null;
    if (G && G.type === 'charge' && p.chg > 0) {   // チャージ型：銃口のあたりに光がたまっていく。満ちると強く光る
      const k = Math.min(1, p.chg / G.full), q = P3(p.x + Math.cos(p.face) * 18, p.y + Math.sin(p.face) * 18, 20);
      c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, (4 + 10 * k) * q.s);
      g.addColorStop(0, `rgba(255,255,255,${0.3 + 0.6 * k})`); g.addColorStop(1, 'rgba(140,200,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, (4 + 10 * k) * q.s, 0, 7); c.fill(); c.restore();
    } }
  for (const s of H.shots) {
    if (s.from === 'en') { drawFoeShot(c, s); continue; }   // 敵の弾：予兆と同じ、静かなくすんだ紅の線（oh_fx.js）
    const pl = s.from === 'pl', z = pl ? 17 : 30, tl = pl ? 0.025 : 0.035, col = pl ? (s.gun === 'shock' ? '#cfe4ff' : s.gun === 'power' ? '#a8f0ff' : '#7fe8ff') : '#ff3b4e';
    c.strokeStyle = 'rgba(20,26,40,.18)'; c.lineWidth = 3; line3(c, [s.x - s.vx * tl, s.y - s.vy * tl, 0], [s.x, s.y, 0]);
    c.save(); c.shadowColor = col; c.shadowBlur = 10; c.strokeStyle = col; c.lineCap = 'round';
    const q = P3(s.x, s.y, z); c.lineWidth = (pl ? 3 + (s.big ? s.big * 0.9 : 0) : 7) * q.s;
    line3(c, [s.x - s.vx * tl, s.y - s.vy * tl, z], [s.x, s.y, z]);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x, q.y, (pl ? 1.5 + (s.big || 0) * 0.5 : 3) * q.s, 0, 7); c.fill(); c.restore();
  }
  // 演出
  for (const f of H.fx) {
    const a = Math.max(0, f.t / f.life);
    if (f.k === 'spark') {
      const q = P3(f.x, f.y, 18), r = P3(f.x - f.vx * 0.03, f.y - f.vy * 0.03, 18);
      c.globalAlpha = a; c.strokeStyle = f.col; c.lineWidth = 2; c.beginPath(); c.moveTo(q.x, q.y); c.lineTo(r.x, r.y); c.stroke();
    } else if (f.k === 'slash') {
      c.globalAlpha = a; c.strokeStyle = '#bff6ff'; c.shadowColor = '#5fe0ff'; c.shadowBlur = 14; c.lineWidth = (7 * a + 2) * P3(f.x, f.y).s;
      const A = Math.min(f.arc || WEAPON.blade.arc, 3.14), R = (f.R || WEAPON.blade.range) - 18, gr = Math.min(1, (1 - a) * 1.6 + 0.2);
      if (f.mo === 't') { const fx = Math.cos(f.a), fy = Math.sin(f.a); line3(c, [f.x + fx * 14, f.y + fy * 14, 14], [f.x + fx * (14 + R * gr), f.y + fy * (14 + R * gr), 14]); }   // 突き：まっすぐ一本
      else if (f.mo === 'w') { pathCircle(c, f.x, f.y, 16, R * gr, f.a - A, f.a + A); c.stroke(); c.lineWidth *= 0.5; pathCircle(c, f.x, f.y, 16, R * 0.45, f.a - 0.9, f.a + 0.9); c.stroke(); }   // 衝撃波：前へ走る弧
      else if (f.mo === 's') { pathCircle(c, f.x, f.y, 16, R, f.a, f.a + 6.28 * gr); c.stroke(); }   // 回転：ぐるりと一周
      else { const d = f.dir || 1, a0 = d > 0 ? f.a - A : f.a + A; pathCircle(c, f.x, f.y, 16, R, Math.min(a0, a0 + d * A * 2 * gr), Math.max(a0, a0 + d * A * 2 * gr)); c.stroke(); }
      c.shadowBlur = 0;
    } else if (f.k === 'zap') {   // 電撃：敵から敵へ、ぎざぎざの細い光
      c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a; c.strokeStyle = '#d6ecff'; c.shadowColor = '#8fd0ff'; c.shadowBlur = 10; c.lineWidth = 2;
      c.beginPath(); const N = 6;
      for (let i = 0; i <= N; i++) { const u = i / N, j = i && i < N ? Math.sin(f.seed + i * 7.3 + H.t * 60) * 9 : 0, dx = f.x2 - f.x, dy = f.y2 - f.y, L = Math.hypot(dx, dy) || 1;
        const q = P3(f.x + dx * u - dy / L * j, f.y + dy * u + dx / L * j, 24); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); }
      c.stroke(); c.restore();
    } else if (f.k === 'bossArc') {
      c.globalAlpha = a; c.strokeStyle = 'rgba(170,45,60,.9)'; c.shadowColor = 'rgba(255,255,255,.6)'; c.shadowBlur = 6; c.lineWidth = 6 * a + 1.5;
      pathCircle(c, f.x, f.y, 30, BOSS.sweep.reach, f.a - BOSS.sweep.arc, f.a + BOSS.sweep.arc); c.stroke(); c.shadowBlur = 0;
    } else if (f.k === 'arc') {
      c.globalAlpha = a; c.strokeStyle = 'rgba(170,45,60,.85)'; c.lineWidth = 3;
      if (f.atk === 'v') { const L = DROID_ATK.v.reach, fx = Math.cos(f.a), fy = Math.sin(f.a); line3(c, [f.x + fx * 14, f.y + fy * 14, 0], [f.x + fx * L, f.y + fy * L, 0]); }   // 縦斬り：前へ一本の線
      else { pathCircle(c, f.x, f.y, 18, DROID_ATK.h.reach, f.a - DROID_ATK.h.arc, f.a + DROID_ATK.h.arc); c.stroke(); }
    } else drawFx3(c, f, a);   // 撃破の光・破片・粒、取得の幾何学（oh_fx.js）
    c.globalAlpha = 1;
  }
  // エデンの構えの名前・HPの棒
  const T = OH_TYPES[OEDEN.state];
  c.textAlign = 'center';
  for (const e of H.enemies) {
    if (e.spawnT > 0 || e.kind === 'boss') continue;   // ボスの体力は画面の上の棒
    const top = e.kind === 'drone' ? 52 : 78, q = P3(e.x, e.y, top);
    if (e.hp < e.maxhp) { c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(q.x - 15, q.y, 30, 4); c.fillStyle = '#ff5a6a'; c.fillRect(q.x - 15, q.y, 30 * Math.max(0, e.hp / e.maxhp), 4); }
    if (false && T) { c.font = '500 11px ' + FONT_UI;   // 対策の名前は、敵の正面の紋章（oh_fx.js の drawEdenAir）に置きかえた
      c.lineWidth = 3; c.strokeStyle = 'rgba(10,10,20,.8)'; c.strokeText(tr(T.foe), q.x, q.y - 4); c.fillStyle = '#ff8a96'; c.fillText(tr(T.foe), q.x, q.y - 4); }
  }
  // ダメージの数字
  for (const d of H.dmgs) { const v = P3(d.x, d.y, d.kind === 'pl' ? 52 : 44); drawDmg(c, d, v.x, v.y); }
  // 文字のポップ
  drawEdenAir(c);   // エデン：対策の紋章・スキャンの線（oh_fx.js）
  drawLeoHp(c);   // レオの体力は足もとに（oh_fx.js）
  drawMarks(c);   // レーザーのラッシュの照準（oh_fx.js）
  drawPops3(c);   // 戦闘中の文字は、すべて同じ意匠（oh_fx.js）
  c.globalAlpha = 1;
  c.restore();

  drawRush(c);
  drawFxScreen(c);   // スロー突入の切断・ボス撃破の白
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

// 攻撃の直前に目が光る：白い芯、赤い輪、十字の光
function eyeGlint(c, x, y, s, e) {
  if (!(e.eyeF > 0)) return;
  const k = e.eyeF / FOE.eyeFlash, R = (7 + 16 * k) * s, L = R * 1.9;
  c.save();
  const g = c.createRadialGradient(x, y, 0, x, y, R);   // 明るい床でも見えるよう、白ではなく赤く光らせる
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.2, 'rgba(255,60,80,.95)'); g.addColorStop(0.55, 'rgba(255,20,50,.45)'); g.addColorStop(1, 'rgba(255,0,40,0)');
  c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, 7); c.fill();
  c.lineCap = 'round'; c.shadowColor = '#ff1030'; c.shadowBlur = 8;
  c.strokeStyle = `rgba(230,10,40,${k})`; c.lineWidth = 3 * s;
  c.beginPath(); c.moveTo(x - L, y); c.lineTo(x + L, y); c.moveTo(x, y - L * 0.35); c.lineTo(x, y + L * 0.35); c.stroke();
  c.shadowBlur = 0; c.strokeStyle = `rgba(255,255,255,${k})`; c.lineWidth = 1 * s;
  c.beginPath(); c.moveTo(x - L * 0.8, y); c.lineTo(x + L * 0.8, y); c.stroke();
  c.restore();
}
// 画像があれば画像で描く（oh_sprites.js）。なければ下の手描きで描く
function sprOr(c, name, o, face, fallback) { if (!sprDraw(c, name, o, face)) fallback(); }

// レオ：3頭身のちびキャラ。黒いくせ毛、金の縁の青い外套、黒い長靴
function leo3(c, p) {
  const blink = p.inv > 0 && p.dodge <= 0 && Math.floor(H.t * 20) % 2;
  c.globalAlpha = blink ? 0.5 : 1;
  shadow(c, p.x, p.y, 12);
  sprOr(c, 'leo', p, p.face, () => leoProc(c, p));
  c.globalAlpha = 1;
}
function leoProc(c, p) {
  const f = p.face, fx = Math.cos(f), fy = Math.sin(f);
  const mv = Math.hypot(p.vx || 0, p.vy || 0) > 20, st = mv ? Math.sin(H.t * 16) : 0;
  const hand = [p.x + Math.cos(f + 0.9) * 9, p.y + Math.sin(f + 0.9) * 9, 17];
  const weapon = () => {
    if (p.weapon === 'blade') {
      const a = p.swing > 0 ? p.swingFace + (0.18 - p.swing) / 0.18 * 2 - 1 : f + 0.6;
      c.save(); c.lineCap = 'round';
      c.strokeStyle = '#eef3ff'; c.lineWidth = 3 * P3(...hand).s;
      const g = [hand[0] + Math.cos(a) * 7, hand[1] + Math.sin(a) * 7, 18]; line3(c, hand, g);   // 柄
      c.strokeStyle = '#8ff0ff'; c.shadowColor = '#3fd8ff'; c.shadowBlur = 12; c.lineWidth = 4 * P3(...hand).s;
      line3(c, g, [hand[0] + Math.cos(a) * 34, hand[1] + Math.sin(a) * 34, 19]);
      c.strokeStyle = '#ffffff'; c.lineWidth = 1.4 * P3(...hand).s; line3(c, g, [hand[0] + Math.cos(a) * 32, hand[1] + Math.sin(a) * 32, 19]);
      c.restore();
    } else {
      c.strokeStyle = '#2a2f3a'; c.lineCap = 'round'; c.lineWidth = 5 * P3(...hand).s;
      const m = [hand[0] + fx * 15, hand[1] + fy * 15, 18]; line3(c, hand, m);
      const q = P3(...m); c.fillStyle = '#ffd36b'; c.beginPath(); c.arc(q.x, q.y, 2 * q.s, 0, 7); c.fill();
    }
  };
  if (fy < 0) weapon();   // 奥を向いているときは、武器が体の向こう側
  const b = P3(p.x, p.y, 0), s = b.s;
  // 長靴（歩くと交互に上がる）
  const k1 = P3(p.x, p.y, 2 + Math.max(0, st) * 3), k2 = P3(p.x, p.y, 2 + Math.max(0, -st) * 3), kt = P3(p.x, p.y, 11);
  c.fillStyle = '#16181f';
  c.fillRect(k1.x - 6 * s, kt.y, 4.5 * s, k1.y - kt.y); c.fillRect(k2.x + 1.5 * s, kt.y, 4.5 * s, k2.y - kt.y);
  // 外套：すその広がった台形
  const hem = P3(p.x, p.y, 8), sh = P3(p.x, p.y, 29);
  c.fillStyle = '#2f5fae'; c.beginPath();
  c.moveTo(sh.x - 7 * s, sh.y); c.lineTo(sh.x + 7 * s, sh.y); c.lineTo(hem.x + 11 * s, hem.y); c.lineTo(hem.x - 11 * s, hem.y); c.closePath(); c.fill();
  c.fillStyle = '#23498a'; c.beginPath();   // 影の側
  c.moveTo(sh.x + 2 * s, sh.y); c.lineTo(sh.x + 7 * s, sh.y); c.lineTo(hem.x + 11 * s, hem.y); c.lineTo(hem.x + 4 * s, hem.y); c.closePath(); c.fill();
  c.strokeStyle = '#d6b15a'; c.lineWidth = 1.6 * s; c.beginPath();
  c.moveTo(hem.x - 11 * s, hem.y); c.lineTo(hem.x + 11 * s, hem.y);
  if (fy > -0.3) { c.moveTo(sh.x + fx * 2 * s, sh.y); c.lineTo(hem.x + fx * 3 * s, hem.y); }   // 前の合わせ
  c.stroke();
  // 腕（袖）
  for (const sx of [-1, 1]) { const a = P3(p.x, p.y, 22); c.fillStyle = '#28539c'; c.beginPath(); c.ellipse(a.x + sx * 8.5 * s, a.y, 3 * s, 6 * s, sx * 0.25, 0, 7); c.fill(); }
  // 頭（全体の3分の1）
  const h = P3(p.x, p.y, 40), r = 8.6 * h.s;
  c.fillStyle = '#1d2230'; c.beginPath(); c.arc(h.x, h.y, r, 0, 7); c.fill();
  // くせ毛のとげ
  c.beginPath();
  for (const [a, l] of [[-2.5, 1.35], [-2.0, 1.5], [-1.5, 1.45], [-1.0, 1.5], [-0.55, 1.3]]) {
    c.moveTo(h.x + Math.cos(a - 0.25) * r * 0.85, h.y + Math.sin(a - 0.25) * r * 0.85);
    c.lineTo(h.x + Math.cos(a) * r * l, h.y + Math.sin(a) * r * l);
    c.lineTo(h.x + Math.cos(a + 0.25) * r * 0.85, h.y + Math.sin(a + 0.25) * r * 0.85);
  }
  c.fill();
  if (fy > -0.35) {
    const cx = h.x + fx * r * 0.3, cy = h.y + r * 0.3;
    c.fillStyle = '#f3dccb'; c.beginPath(); c.ellipse(cx, cy, r * 0.7 * (1 - Math.abs(fx) * 0.25), r * 0.55, 0, 0, 7); c.fill();
    c.fillStyle = '#1d2230'; c.beginPath(); c.ellipse(h.x + fx * r * 0.2, h.y - r * 0.1, r * 0.88, r * 0.42, 0, 0, 7); c.fill();   // 前髪
    for (const sx of [-1, 1]) {
      const ex = cx + sx * r * 0.28 + fx * r * 0.12;
      if (Math.abs(fx) < 0.7 || sx === Math.sign(fx)) {
        c.fillStyle = '#2a3550'; c.beginPath(); c.ellipse(ex, cy + r * 0.1, r * 0.13, r * 0.19, 0, 0, 7); c.fill();
        c.fillStyle = '#fff'; c.beginPath(); c.arc(ex + r * 0.04, cy + r * 0.03, r * 0.05, 0, 7); c.fill();
      }
    }
  }
  if (fy >= 0) weapon();
}

// ドローン：宙に浮く眼球。陶器の殻のすき間から、赤い瞳がこちらを追う。下に配線が垂れる
function drone3(c, e) {
  const z = 32 + Math.sin(e.bob) * 3;
  if (e.spawnT > 0) c.globalAlpha = 1 - e.spawnT / 0.5;
  shadow(c, e.x, e.y, 11, 0.2);
  sprOr(c, 'drone', { x: e.x, y: e.y, z: z - 14, hurt: e.hurt }, e.face, () => droneProc(c, e, z));
  const q = P3(e.x, e.y, z);
  eyeGlint(c, q.x + Math.cos(e.face) * 4 * q.s, q.y + Math.sin(e.face) * 2 * q.s, q.s, e);
  c.globalAlpha = 1;
}
function droneProc(c, e, z) {
  const q = P3(e.x, e.y, z), s = q.s, R = 11 * s;
  // 垂れた配線（ゆらゆら）
  c.strokeStyle = '#2b2e36'; c.lineWidth = 1.3 * s; c.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const ox = (i - 1) * 5 * s, w = Math.sin(H.t * 3 + e.bob + i * 2);
    c.beginPath(); c.moveTo(q.x + ox, q.y + R * 0.7);
    c.quadraticCurveTo(q.x + ox + w * 5 * s, q.y + R * 1.5, q.x + ox - w * 3 * s, q.y + R * (2.1 + i % 2 * 0.4)); c.stroke();
  }
  // 白目
  const g = c.createRadialGradient(q.x - R * 0.3, q.y - R * 0.4, R * 0.1, q.x, q.y, R);
  g.addColorStop(0, e.hurt > 0 ? '#ffffff' : '#fbf6ee'); g.addColorStop(1, '#c9bfb2');
  c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, R, 0, 7); c.fill();
  // 血管
  c.strokeStyle = 'rgba(190,40,50,.55)'; c.lineWidth = 0.8 * s;
  for (let i = 0; i < 5; i++) {
    const a = e.bob * 0.1 + i * 1.3;
    c.beginPath(); c.moveTo(q.x + Math.cos(a) * R * 0.95, q.y + Math.sin(a) * R * 0.95);
    c.quadraticCurveTo(q.x + Math.cos(a + 0.3) * R * 0.7, q.y + Math.sin(a + 0.3) * R * 0.7, q.x + Math.cos(a - 0.1) * R * 0.5, q.y + Math.sin(a - 0.1) * R * 0.5); c.stroke();
  }
  // 瞳：プレイヤーの方へ動く。溜めているあいだは瞳孔が細くなる
  const px = Math.cos(e.face), py = Math.sin(e.face) * 0.55 + 0.25;
  const ix = q.x + px * R * 0.45, iy = q.y + py * R * 0.45, ir = R * 0.46;
  c.save(); c.fillStyle = '#b3101f'; c.shadowColor = '#ff2240'; c.shadowBlur = e.st === 'charge' ? 14 : 6;
  c.beginPath(); c.ellipse(ix, iy, ir * (1 - Math.abs(px) * 0.25), ir, 0, 0, 7); c.fill(); c.restore();
  c.fillStyle = '#ff4a5c'; c.beginPath(); c.ellipse(ix, iy, ir * 0.6, ir * 0.6, 0, 0, 7); c.fill();
  c.fillStyle = '#0b0b0f'; c.beginPath(); c.ellipse(ix, iy, e.st === 'charge' ? ir * 0.12 : ir * 0.3, ir * 0.5, 0, 0, 7); c.fill();
  // 陶器の殻（上下のまぶた）。まばたきすることがある
  const blinkK = Math.max(0, Math.sin(H.t * 0.9 + e.bob * 3) - 0.97) * 30;
  const lid = R * (0.25 + blinkK * 0.6);
  c.fillStyle = '#eef1f6'; c.strokeStyle = '#1a1d25'; c.lineWidth = 1;
  c.beginPath(); c.arc(q.x, q.y, R * 1.12, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(q.x, q.y - R + lid * 2.2, q.x - R * 1.1, q.y - R * 0.18); c.fill(); c.stroke();
  c.beginPath(); c.arc(q.x, q.y, R * 1.12, Math.PI * 0.08, Math.PI * 0.92); c.quadraticCurveTo(q.x, q.y + R - lid * 1.2, q.x + R * 1.1, q.y + R * 0.18); c.fill(); c.stroke();
  // 横の噴射口
  c.fillStyle = '#23262e';
  for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(q.x + sx * R * 1.18, q.y, 2.2 * s, 3.6 * s, 0, 0, 7); c.fill(); }
}

// ドロイド：細長いマネキン。首をかしげて、ときどきガクッと震える。攻撃の前だけ首がまっすぐになる
function droid3(c, e) {
  if (e.spawnT > 0) c.globalAlpha = 1 - e.spawnT / 0.5;
  shadow(c, e.x, e.y, 13);
  sprOr(c, 'droid', e, e.face, () => droidProc(c, e));
  const h = P3(e.x, e.y, 64), fx = Math.cos(e.face);
  if (Math.sin(e.face) > -0.5) eyeGlint(c, h.x + fx * 2 * h.s, h.y, h.s, e);
  // 障壁（レーザー型への対策）：体の前に立つ光の弧
  if (OEDEN.is('laser') && e.spawnT <= 0) {
    c.strokeStyle = 'rgba(160,220,255,.85)'; c.lineWidth = 2.5;
    for (const zz of [8, 28, 48]) { pathCircle(c, e.x, e.y, zz, e.r + 9, e.face - 1.1, e.face + 1.1); c.stroke(); }
  }
  c.globalAlpha = 1;
}
function droidTilt(e) {
  if (e.st === 'windup' || e.st === 'strike') return 0;
  let t = 0.38 * e.orbit;
  if (Math.sin(H.t * 1.7 + e.bob * 5) > 0.9) t += Math.sin(H.t * 70) * 0.45;   // ガクッ
  return t;
}
function droidProc(c, e) {
  const f = e.face, fx = Math.cos(f), fy = Math.sin(f);
  const hot = e.st === 'windup' || e.st === 'strike';
  const aa = f + (e.st === 'windup' ? -1.3 : e.st === 'strike' ? 0.9 : 0.6);
  const sh = [e.x + Math.cos(f + 1.3) * 8, e.y + Math.sin(f + 1.3) * 8, 50];
  const arm = () => {
    c.save(); c.lineCap = 'round';
    const el = [sh[0] + Math.cos(aa) * 12, sh[1] + Math.sin(aa) * 12, 40];
    c.strokeStyle = '#1a1d25'; c.lineWidth = 3.8 * P3(...sh).s; line3(c, sh, el);
    c.strokeStyle = '#d8dce4'; c.lineWidth = 2.4 * P3(...sh).s; line3(c, sh, el);
    // 刃の腕：細く長い
    c.strokeStyle = hot ? '#ff3b4e' : '#2a2d36'; c.lineWidth = 2 * P3(...sh).s; if (hot) { c.shadowColor = '#ff3b4e'; c.shadowBlur = 10; }
    line3(c, el, [el[0] + Math.cos(aa) * 30, el[1] + Math.sin(aa) * 30, 34]); c.restore();
  };
  if (fy < 0) arm();
  const b = P3(e.x, e.y, 0), kn = P3(e.x, e.y, 15), hp = P3(e.x, e.y, 28), t = P3(e.x, e.y, 50), s = b.s;
  const bend = 3 * s * (e.st === 'windup' ? 1.8 : 1);
  // 長い脚：ひざが外へ曲がる
  c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [col, lw] of [['#1a1d25', 4.2], ['#e3e6ec', 2.6]]) {   // 黒いふち → 白い脚
    c.strokeStyle = col; c.lineWidth = lw * s; c.beginPath();
    c.moveTo(b.x - 3 * s, b.y); c.lineTo(kn.x - 3 * s - bend, kn.y); c.lineTo(hp.x - 2.5 * s, hp.y);
    c.moveTo(b.x + 3 * s, b.y); c.lineTo(kn.x + 3 * s + bend, kn.y); c.lineTo(hp.x + 2.5 * s, hp.y); c.stroke();
  }
  c.fillStyle = '#1a1d25'; for (const sx of [-1, 1]) { c.beginPath(); c.arc(kn.x + sx * (3 * s + bend), kn.y, 1.6 * s, 0, 7); c.fill(); }   // ひざの関節
  // 細い胴：腰がくびれ、背骨が見える
  c.fillStyle = e.hurt > 0 ? '#fff' : '#eef1f5'; c.strokeStyle = '#1a1d25'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(t.x - 8 * s, t.y); c.lineTo(t.x + 8 * s, t.y); c.lineTo(hp.x + 2.5 * s, hp.y - 6 * s); c.lineTo(hp.x + 4 * s, hp.y); c.lineTo(hp.x - 4 * s, hp.y); c.lineTo(hp.x - 2.5 * s, hp.y - 6 * s); c.closePath(); c.fill(); c.stroke();
  c.strokeStyle = 'rgba(30,32,40,.55)';
  for (let i = 1; i < 5; i++) { const y = t.y + (hp.y - t.y) * i / 5.5; c.beginPath(); c.moveTo(t.x - 4 * s, y); c.lineTo(t.x + 4 * s, y); c.stroke(); }   // あばら
  // だらりと下がった、もう片方の腕
  const sh2 = P3(e.x + Math.cos(f - 1.3) * 8, e.y + Math.sin(f - 1.3) * 8, 49), hd2 = P3(e.x + Math.cos(f - 1.4) * 10, e.y + Math.sin(f - 1.4) * 10, 22);
  for (const [col, lw] of [['#1a1d25', 3.4], ['#d8dce4', 2]]) { c.strokeStyle = col; c.lineWidth = lw * s; c.beginPath(); c.moveTo(sh2.x, sh2.y); c.lineTo(hd2.x + Math.sin(H.t * 2 + e.bob) * 1.5 * s, hd2.y); c.stroke(); }
  // 細い首と、かしげた頭（顔のない仮面、細い一つ目）
  const nk = P3(e.x, e.y, 56), h = P3(e.x, e.y, 64), tilt = droidTilt(e);
  c.strokeStyle = '#2a2d36'; c.lineWidth = 2 * s; c.beginPath(); c.moveTo(t.x, t.y); c.lineTo(nk.x, nk.y); c.stroke();
  c.save(); c.translate(h.x, h.y); c.rotate(tilt);
  c.fillStyle = e.hurt > 0 ? '#fff' : '#f3f5f8'; c.strokeStyle = '#1a1d25'; c.lineWidth = 1;
  c.beginPath(); c.ellipse(0, 0, 6 * s, 8.5 * s, 0, 0, 7); c.fill(); c.stroke();
  if (fy > -0.5) {
    c.strokeStyle = 'rgba(40,40,50,.45)'; c.lineWidth = 0.7 * s;   // ひび
    c.beginPath(); c.moveTo(-2 * s + fx * 2 * s, -8 * s); c.lineTo(-1 * s + fx * 2 * s, -3 * s); c.lineTo(-3 * s + fx * 2 * s, 1 * s); c.stroke();
    c.save(); c.fillStyle = '#ff2240'; c.shadowColor = '#ff2240'; c.shadowBlur = 10;
    c.fillRect(-4.5 * s + fx * 2 * s, -0.8 * s, 9 * s * (1 - Math.abs(fx) * 0.4), 1.8 * s); c.restore();
    c.fillStyle = 'rgba(40,40,50,.35)'; c.fillRect(-1.5 * s + fx * 2 * s, 4 * s, 3 * s, 0.8 * s);   // 口の線
  }
  c.restore();
  if (fy >= 0) arm();
}

// ---------- ボス：重装の警備メカ ----------
// 4本の太い脚で這う、白い装甲の胴。前に沈んだ頭には、ひび割れた仮面と巨大な一つ目。右腕は大きな刃、左腕は盾
// 第2段階では装甲が外れ、黒い骨組みと赤く光る芯がむき出しになる
function boss3(c, e) {
  const f = e.face, fx = Math.cos(f), fy = Math.sin(f), P2 = e.phase === 2;
  const jit = e.st === 'stun' ? Math.sin(H.t * 50) * 2 : 0, x = e.x + jit, y = e.y;
  shadow(c, x, y, 44, 0.3);
  const white = e.hurt > 0 ? '#ffffff' : '#eef1f6', side = e.hurt > 0 ? '#f4f4f4' : '#b9c0cc', dark = '#1a1d25';
  // 脚（後ろ側から描く）
  const legs = [f + 0.8, f - 0.8, f + 2.3, f - 2.3].map((a, i) => ({ a, i, y: Math.sin(a) }));
  legs.sort((a, b) => a.y - b.y);
  const legDraw = L => {
    const lift = e.st === 'walk' ? Math.max(0, Math.sin(e.bob * 3 + L.i * 1.6)) * 6 : 0;
    const hip = [x + Math.cos(L.a) * 18, y + Math.sin(L.a) * 18, 30], knee = [x + Math.cos(L.a) * 38, y + Math.sin(L.a) * 38, 40 + lift], foot = [x + Math.cos(L.a) * 50, y + Math.sin(L.a) * 50, lift];
    const s = P3(...hip).s;
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const [col, w] of [[dark, 9], [P2 ? '#4a505e' : '#dfe3ea', 6]]) { c.strokeStyle = col; c.lineWidth = w * s; c.beginPath(); const a = P3(...hip), b = P3(...knee), d = P3(...foot); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.lineTo(d.x, d.y); c.stroke(); }
    const k = P3(...knee); c.fillStyle = '#ff2240'; c.beginPath(); c.arc(k.x, k.y, 2 * s, 0, 7); c.fill();
  };
  for (const L of legs) if (L.y < 0) legDraw(L);
  // 腕
  const sh = a => [x + Math.cos(a) * 30, y + Math.sin(a) * 30, 54];
  const bladeA = e.st === 'sweep' ? f + 1.7 : e.st === 'sweepHit' ? f - 1.3 : f + 0.5;
  const hot = e.st === 'sweep' || e.st === 'sweepHit';
  const bladeArm = () => {
    const s0 = sh(f + 1.4), el = [s0[0] + Math.cos(bladeA) * 16, s0[1] + Math.sin(bladeA) * 16, 46];
    const tip = [el[0] + Math.cos(bladeA) * 70, el[1] + Math.sin(bladeA) * 70, 40], s = P3(...s0).s;
    c.save(); c.lineCap = 'round';
    c.strokeStyle = dark; c.lineWidth = 9 * s; line3(c, s0, el);
    c.strokeStyle = P2 ? '#4a505e' : '#dfe3ea'; c.lineWidth = 6 * s; line3(c, s0, el);
    if (hot) { c.shadowColor = '#ff2240'; c.shadowBlur = 16; }
    c.strokeStyle = hot ? '#ff3b4e' : '#2a2d36'; c.lineWidth = 6 * s; line3(c, el, tip);
    c.strokeStyle = hot ? '#ffd0d4' : '#8b919e'; c.lineWidth = 1.6 * s; line3(c, el, tip);
    c.restore();
  };
  const shieldArm = () => {
    const s0 = sh(f - 1.4), s = P3(...s0).s, guard = OEDEN.is('laser');
    const a = guard ? f - 0.25 : f - 1.2, cx = x + Math.cos(a) * 44, cy = y + Math.sin(a) * 44;
    c.strokeStyle = dark; c.lineWidth = 7 * s; line3(c, s0, [cx, cy, 44]);
    // 盾の板（縦に3段）
    for (const z of [26, 40, 54]) {
      c.strokeStyle = guard ? 'rgba(170,225,255,.95)' : (P2 ? '#5a606e' : '#cfd5df'); c.lineWidth = 6 * s;
      pathCircle(c, x, y, z, 44, a - 0.45, a + 0.45); c.stroke();
    }
  };
  const back = fy < 0;   // 奥を向いている
  if (!back) { if (Math.sin(f + 1.4) < 0) bladeArm(); if (Math.sin(f - 1.4) < 0) shieldArm(); }
  else { bladeArm(); shieldArm(); }
  // 胴
  const b0 = P3(x, y, 24), b1 = P3(x, y, 62), s = b0.s, R0 = 30 * s, R1 = 26 * s;
  c.fillStyle = P2 ? '#2c3039' : side;
  c.beginPath(); c.ellipse(b0.x, b0.y, R0, R0 * CAM.sin, 0, 0, Math.PI); c.lineTo(b1.x - R1, b1.y); c.lineTo(b1.x + R1, b1.y); c.closePath(); c.fill();
  c.fillStyle = P2 ? '#3a3f4c' : white; c.strokeStyle = dark; c.lineWidth = 1.2;
  c.beginPath(); c.ellipse(b1.x, b1.y, R1, R1 * CAM.sin, 0, 0, 7); c.fill(); c.stroke();
  if (!P2) {
    // 装甲の継ぎ目
    c.strokeStyle = 'rgba(30,34,44,.35)'; c.lineWidth = 1;
    for (const z of [36, 48]) { pathCircle(c, x, y, z, 29, 0, Math.PI); c.stroke(); }
    c.fillStyle = '#ff2240'; for (const z of [32, 44]) { const q = P3(x + 29, y + 4, z); c.fillRect(q.x - 3 * s, q.y, 4 * s, 1.5 * s); }
  } else {
    // むき出しの芯と配線
    const core = P3(x, y, 46), g = c.createRadialGradient(core.x, core.y, 0, core.x, core.y, 20 * s);
    g.addColorStop(0, 'rgba(255,220,220,1)'); g.addColorStop(0.3, 'rgba(255,40,70,.9)'); g.addColorStop(1, 'rgba(255,0,40,0)');
    c.fillStyle = g; c.beginPath(); c.arc(core.x, core.y, (16 + Math.sin(H.t * 8) * 3) * s, 0, 7); c.fill();
    c.strokeStyle = '#15171d'; c.lineWidth = 1.5 * s;
    for (let i = 0; i < 5; i++) { const a = i * 1.25 + H.t * 0.3, q = P3(x + Math.cos(a) * 26, y + Math.sin(a) * 26, 30); c.beginPath(); c.moveTo(core.x, core.y); c.quadraticCurveTo((core.x + q.x) / 2 + Math.sin(H.t * 3 + i) * 4 * s, q.y + 8 * s, q.x, q.y); c.stroke(); }
  }
  // 頭：胴の前に沈んだ仮面と、巨大な一つ目
  const hx = x + fx * 16, hy = y + fy * 16, h = P3(hx, hy, 66), hr = 15 * h.s;
  const head = () => {
    c.fillStyle = e.hurt > 0 ? '#fff' : '#f3f5f8'; c.strokeStyle = dark; c.lineWidth = 1.2;
    c.beginPath(); c.ellipse(h.x, h.y, hr, hr * 0.9, 0, 0, 7); c.fill(); c.stroke();
    if (back) {   // 後ろ：排気口
      c.fillStyle = '#2a2d36'; for (const o of [-0.35, 0, 0.35]) c.fillRect(h.x + o * hr - 1.5 * h.s, h.y - hr * 0.4, 3 * h.s, hr * 0.8);
      return;
    }
    c.strokeStyle = 'rgba(40,40,50,.5)'; c.lineWidth = 0.9 * h.s;   // ひび
    c.beginPath(); c.moveTo(h.x - hr * 0.6, h.y - hr * 0.7); c.lineTo(h.x - hr * 0.2, h.y - hr * 0.3); c.lineTo(h.x - hr * 0.45, h.y + hr * 0.1); c.stroke();
    // 目：レオを追う。動けないときは、ちらつく
    const p = H.pl, la = Math.atan2(p.y - hy, p.x - hx), ex = h.x + Math.cos(la) * hr * 0.25, ey = h.y + Math.sin(la) * hr * 0.15 + hr * 0.05;
    const dim = e.st === 'stun' && Math.floor(H.t * 12) % 2;
    c.fillStyle = '#fbf6ee'; c.beginPath(); c.ellipse(ex, ey, hr * 0.62, hr * 0.48, 0, 0, 7); c.fill();
    c.save(); c.fillStyle = dim ? '#5a1018' : '#c0101f'; c.shadowColor = '#ff2240'; c.shadowBlur = dim ? 0 : 12;
    c.beginPath(); c.arc(ex + Math.cos(la) * hr * 0.12, ey, hr * 0.36, 0, 7); c.fill(); c.restore();
    c.fillStyle = '#0b0b0f'; c.beginPath(); c.ellipse(ex + Math.cos(la) * hr * 0.14, ey, hr * (e.st === 'aim' ? 0.06 : 0.14), hr * 0.3, 0, 0, 7); c.fill();
    eyeGlint(c, ex, ey, h.s * 1.6, e);
  };
  head();
  for (const L of legs) if (L.y >= 0) legDraw(L);
  if (!back) { if (Math.sin(f + 1.4) >= 0) bladeArm(); if (Math.sin(f - 1.4) >= 0) shieldArm(); }
  if (e.st === 'stun') {   // 頭の上で回る火花
    const q = P3(x, y, 90);
    c.fillStyle = '#ffd36b'; for (let i = 0; i < 3; i++) { const a = H.t * 6 + i * 2.1; c.beginPath(); c.arc(q.x + Math.cos(a) * 16, q.y + Math.sin(a) * 5, 2.5, 0, 7); c.fill(); }
  }
}
// ボスの攻撃の予告（地面に描く）
function bossGround3(c, e) {
  const K = bossK(e);
  if (e.st === 'sweep') {
    const k = 1 - e.t / (BOSS.sweep.windup * K);
    c.fillStyle = `rgba(255,40,60,${0.15 + k * 0.3})`;
    pathCircle(c, e.x, e.y, 0, BOSS.sweep.reach + 10, e.face - BOSS.sweep.arc, e.face + BOSS.sweep.arc, true); c.fill();
  }
  if (e.st === 'aim' || e.st === 'dash') {
    const k = e.st === 'aim' ? 1 - e.t / (BOSS.dash.aim * K) : 1, L = BOSS.dash.speed * BOSS.dash.time;
    const fx = Math.cos(e.face), fy = Math.sin(e.face), w = e.r + 6;
    const pts = [[e.x - fy * w, e.y + fx * w], [e.x + fx * L - fy * w, e.y + fy * L + fx * w], [e.x + fx * L + fy * w, e.y + fy * L - fx * w], [e.x + fy * w, e.y - fx * w]].map(([a, b]) => P3(a, b, 0));
    c.fillStyle = `rgba(255,40,60,${e.st === 'dash' ? 0.12 : 0.1 + k * 0.25})`;
    c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.fill();
    c.strokeStyle = `rgba(255,40,60,${0.3 + k * 0.5})`; c.lineWidth = 2; c.stroke();
  }
  if (e.st === 'ring') {
    c.strokeStyle = 'rgba(255,40,60,.45)'; c.lineWidth = 2; c.setLineDash([6, 6]);
    for (let i = 0; i < BOSS.ring.n; i++) { const a = i * Math.PI * 2 / BOSS.ring.n + (e.waves % 2 ? Math.PI / BOSS.ring.n : 0); line3(c, [e.x + Math.cos(a) * 40, e.y + Math.sin(a) * 40, 0], [e.x + Math.cos(a) * 110, e.y + Math.sin(a) * 110, 0]); }
    c.setLineDash([]);
  }
  for (const s of e.stomps) {
    if (s.done) continue;
    const k = 1 - Math.max(0, s.t) / s.life;
    c.fillStyle = `rgba(255,40,60,${0.12 + k * 0.25})`; pathCircle(c, s.x, s.y, 0, BOSS.stomp.r * k); c.fill();
    c.strokeStyle = 'rgba(255,40,60,.8)'; c.lineWidth = 2; pathCircle(c, s.x, s.y, 0, BOSS.stomp.r); c.stroke();
  }
}
