// 縦画面・片手操作の試作：見下ろしの2D描画（3Dにする前の、操作確認用の仮の見た目）
'use strict';

const ocv = document.getElementById('cv'), octx = ocv.getContext('2d');
let OW = 0, OH = 0, ODPR = 1, OS = 1, ocamX = 0, ocamY = 0;
const VIEW_W = 400;          // 画面の横幅に入る、ゲーム内の幅
const PL_SCREEN_Y = 0.44;    // レオを置く高さ（画面の上から）。下は指で隠れやすいので、前方を広く見せる

function ohResize() {
  const box = ocv.parentElement.getBoundingClientRect();
  ODPR = Math.min(2, devicePixelRatio || 1);
  OW = box.width; OH = box.height;
  ocv.width = Math.round(OW * ODPR); ocv.height = Math.round(OH * ODPR);
  ocv.style.width = OW + 'px'; ocv.style.height = OH + 'px';
  OS = OW / VIEW_W;
}
addEventListener('resize', ohResize);

function ohDraw() {
  const c = octx, p = H.pl;
  const vw = OW / OS, vh = OH / OS;
  ocamX = lerp(ocamX, p.x - vw / 2, 0.15); ocamY = lerp(ocamY, p.y - vh * PL_SCREEN_Y, 0.15);
  c.setTransform(ODPR, 0, 0, ODPR, 0, 0);
  c.fillStyle = '#0b0f18'; c.fillRect(0, 0, OW, OH);
  c.save();
  c.translate((Math.random() - .5) * H.shake, (Math.random() - .5) * H.shake);
  c.scale(OS, OS); c.translate(-ocamX, -ocamY);

  // 床：白い広場のタイル
  c.fillStyle = '#d6dbe4'; c.fillRect(0, 0, ARENA.w, ARENA.h);
  c.strokeStyle = 'rgba(60,70,90,.12)'; c.lineWidth = 1;
  const x0 = Math.max(0, Math.floor(ocamX / 80) * 80), y0 = Math.max(0, Math.floor(ocamY / 80) * 80);
  c.beginPath();
  for (let x = x0; x < Math.min(ARENA.w, ocamX + vw + 80); x += 80) { c.moveTo(x, Math.max(0, ocamY)); c.lineTo(x, Math.min(ARENA.h, ocamY + vh)); }
  for (let y = y0; y < Math.min(ARENA.h, ocamY + vh + 80); y += 80) { c.moveTo(Math.max(0, ocamX), y); c.lineTo(Math.min(ARENA.w, ocamX + vw), y); }
  c.stroke();
  // ところどころの植えこみと、光る床のライン
  for (let gx = 200; gx < ARENA.w; gx += 400) for (let gy = 240; gy < ARENA.h; gy += 480) {
    if (gx < ocamX - 60 || gx > ocamX + vw + 60 || gy < ocamY - 60 || gy > ocamY + vh + 60) continue;
    c.fillStyle = '#eef1f6'; c.beginPath(); c.arc(gx, gy, 34, 0, 7); c.fill();
    c.fillStyle = '#9fb7a6'; c.beginPath(); c.arc(gx, gy, 26, 0, 7); c.fill();
    c.strokeStyle = 'rgba(80,200,255,.35)'; c.lineWidth = 2; c.beginPath(); c.arc(gx, gy, 46, 0, 7); c.stroke();
  }
  c.strokeStyle = '#1a2030'; c.lineWidth = 40; c.strokeRect(-20, -20, ARENA.w + 40, ARENA.h + 40);

  // お茶・残像
  for (const f of H.fx) {
    if (f.k === 'part') { c.globalAlpha = Math.min(1, f.t / 2); c.fillStyle = '#e8eef6'; c.strokeStyle = '#3a4252'; c.beginPath(); for (let i = 0; i < 6; i++) { const a = H.t * 3 + f.spin + i * Math.PI / 3; c.lineTo(f.x + Math.cos(a) * 5.5, f.y + Math.sin(a) * 5.5); } c.closePath(); c.fill(); c.stroke(); c.fillStyle = '#6fd8ff'; c.beginPath(); c.arc(f.x, f.y, 2, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (f.k === 'tea') { const a = Math.min(1, f.t); c.globalAlpha = a; c.fillStyle = '#fff'; c.beginPath(); c.arc(f.x, f.y, 9, 0, 7); c.fill(); c.fillStyle = '#7fc89a'; c.beginPath(); c.arc(f.x, f.y, 6, 0, 7); c.fill(); c.globalAlpha = 1; }
    if (f.k === 'ghost') { c.globalAlpha = f.t / f.life * 0.4; c.fillStyle = '#6fd8ff'; c.beginPath(); c.arc(f.x, f.y, 13, 0, 7); c.fill(); c.globalAlpha = 1; }
  }
  // 敵の予告
  for (const e of H.enemies) {
    if (e.kind === 'drone' && e.st === 'charge') {
      const k = 1 - e.t / FOE.drone.charge;
      c.strokeStyle = `rgba(255,40,60,${0.2 + k * 0.5})`; c.lineWidth = 1 + k * 3; c.setLineDash([10, 8]);
      c.beginPath();
      for (const d of [-1, 0, 1]) { const a = e.face + d * FOE.drone.spread; c.moveTo(e.x, e.y); c.lineTo(e.x + Math.cos(a) * 420, e.y + Math.sin(a) * 420); }
      c.stroke(); c.setLineDash([]);
    }
    if (e.kind === 'droid' && e.st === 'windup') {
      const A = DROID_ATK[e.atk || 'h'], k = clamp(1 - e.t / (e.wt || A.windup), 0, 1);
      c.fillStyle = `rgba(255,40,60,${0.12 + k * 0.25})`;
      if (e.atk === 'v') { c.save(); c.translate(e.x, e.y); c.rotate(e.face); c.fillRect(0, -A.w / 2, A.reach + 6, A.w); c.restore(); }
      else { c.beginPath(); c.moveTo(e.x, e.y); c.arc(e.x, e.y, A.reach + 10, e.face - A.arc, e.face + A.arc); c.closePath(); c.fill(); }
    }
  }
  // 影
  const ents = [p, ...H.enemies];
  c.fillStyle = 'rgba(20,26,40,.22)';
  for (const o of ents) { c.beginPath(); c.ellipse(o.x + 3, o.y + 6, (o.r || OP.r) * 1.05, (o.r || OP.r) * 0.6, 0, 0, 7); c.fill(); }
  // 敵
  for (const e of H.enemies) e.kind === 'boss' ? drawBossTop(c, e) : e.kind === 'drone' ? drawDroneTop(c, e) : drawDroidTop(c, e);
  // レオ
  if (!p.dead) drawLeoTop(c, p);
  // 弾
  for (const s of H.shots) {
    c.save(); const col = s.from === 'pl' ? '#7fe8ff' : '#ff3b4e';
    c.shadowColor = col; c.shadowBlur = 10; c.strokeStyle = col; c.lineCap = 'round'; c.lineWidth = s.from === 'pl' ? 3 : 7;
    const tl = s.from === 'pl' ? 0.025 : 0.035;
    c.beginPath(); c.moveTo(s.x - s.vx * tl, s.y - s.vy * tl); c.lineTo(s.x, s.y); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.arc(s.x, s.y, s.from === 'pl' ? 1.5 : 3, 0, 7); c.fill(); c.restore();
  }
  // 演出
  for (const f of H.fx) {
    const a = Math.max(0, f.t / f.life);
    if (f.k === 'spark') { c.globalAlpha = a; c.strokeStyle = f.col; c.lineWidth = 2; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo(f.x - f.vx * 0.03, f.y - f.vy * 0.03); c.stroke(); }
    else if (f.k === 'still' || f.k === 'ready') { const a = f.t / f.life, still = f.k === 'still'; c.globalAlpha = still ? 1 - a * 0.6 : a; c.strokeStyle = still ? '#ecebe8' : '#bfe9ff'; c.lineWidth = still ? 1.5 : 2.5; c.beginPath(); c.arc(H.pl.x, H.pl.y, still ? 18 + 80 * a : 18 + 60 * (1 - a), 0, 7); c.stroke(); }
    else if (f.k === 'ring') { c.globalAlpha = a; c.strokeStyle = '#ffb08a'; c.lineWidth = 3; c.beginPath(); c.arc(f.x, f.y, f.r * (1 - a) + 6, 0, 7); c.stroke(); }
    else if (f.k === 'slash') {
      c.globalAlpha = a; c.strokeStyle = '#bff6ff'; c.shadowColor = '#5fe0ff'; c.shadowBlur = 14; c.lineWidth = 7 * a + 2;
      const A = Math.min(f.arc || WEAPON.blade.arc, 3.14), R = (f.R || WEAPON.blade.range) - 18, g = Math.min(1, (1 - a) * 1.6 + 0.2); c.beginPath(); if (f.mo === 't') { c.moveTo(f.x, f.y); c.lineTo(f.x + Math.cos(f.a) * R * g, f.y + Math.sin(f.a) * R * g); } else if (f.mo === 's') c.arc(f.x, f.y, R, f.a, f.a + 6.28 * g); else if (f.mo === 'w') c.arc(f.x, f.y, R * g, f.a - A, f.a + A); else c.arc(f.x, f.y, R, f.a - A, f.a - A + A * 2 * g); c.stroke(); c.shadowBlur = 0;
    } else if (f.k === 'zap') { c.globalAlpha = a; c.strokeStyle = '#d6ecff'; c.lineWidth = 2; c.beginPath(); c.moveTo(f.x, f.y); c.lineTo((f.x + f.x2) / 2 + Math.sin(f.seed) * 8, (f.y + f.y2) / 2 + Math.cos(f.seed) * 8); c.lineTo(f.x2, f.y2); c.stroke();
    } else if (f.k === 'bossArc') { c.globalAlpha = a; c.strokeStyle = '#ff3b4e'; c.lineWidth = 10 * a + 2; c.beginPath(); c.arc(f.x, f.y, BOSS.sweep.reach, f.a - BOSS.sweep.arc, f.a + BOSS.sweep.arc); c.stroke();
    } else if (f.k === 'arc') { c.globalAlpha = a; c.strokeStyle = '#ff4b5a'; c.lineWidth = 6; c.beginPath(); if (f.atk === 'v') { c.moveTo(f.x, f.y); c.lineTo(f.x + Math.cos(f.a) * DROID_ATK.v.reach, f.y + Math.sin(f.a) * DROID_ATK.v.reach); } else c.arc(f.x, f.y, DROID_ATK.h.reach, f.a - DROID_ATK.h.arc, f.a + DROID_ATK.h.arc); c.stroke(); }
    c.globalAlpha = 1;
  }
  // エデンの構えの名前
  const T = OH_TYPES[OEDEN.state];
  if (T) {
    c.font = '500 11px ' + FONT_UI; c.textAlign = 'center'; c.lineWidth = 3; c.strokeStyle = 'rgba(10,10,20,.8)';
    for (const e of H.enemies) if (e.spawnT <= 0) { c.strokeText(tr(T.foe), e.x, e.y - e.r - 12); c.fillStyle = '#ff8a96'; c.fillText(tr(T.foe), e.x, e.y - e.r - 12); }
  }
  // ダメージの数字
  for (const d of H.dmgs) drawDmg(c, d, d.x, d.y - 20);
  // 文字のポップ
  c.textAlign = 'center';
  for (const q of H.pops) {
    c.globalAlpha = Math.min(1, q.t / q.life * 2);
    c.font = '500 17px ' + FONT_UI; c.lineWidth = 4; c.strokeStyle = 'rgba(10,10,20,.85)';
    c.strokeText(q.text, q.x, q.y); c.fillStyle = q.col; c.fillText(q.text, q.x, q.y);
  }
  c.globalAlpha = 1;
  c.restore();

  // 画面全体の色
  drawRush(c);
  if (H.flash > 0) { c.fillStyle = `rgba(255,60,80,${H.flash * 0.3})`; c.fillRect(0, 0, OW, OH); }
  // 指のスティック（画面の座標）
  const t = GES.touch;
  if (t) {
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 2; c.beginPath(); c.arc(t.ox, t.oy, GCFG.stickR, 0, 7); c.stroke();
    const dx = t.cx - t.ox, dy = t.cy - t.oy, d = Math.hypot(dx, dy), k = d > GCFG.stickR ? GCFG.stickR / d : 1;
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.arc(t.ox + dx * k, t.oy + dy * k, 20, 0, 7); c.fill();
  }
}

// ダメージの数字（画面の座標 sx, sy）。出た瞬間に少し大きく、上へ浮いて消える
// ダメージの数字：戦闘中の文字と同じ意匠（細い字・広い字間・下に細い線）。出るとき字間が締まり、静かに昇って消える
function drawDmg(c, d, sx, sy) {
  const a = d.t / d.life, age = 1 - a, pl = d.kind === 'pl';
  const inA = Math.min(1, age / 0.14), ease = 1 - Math.pow(1 - inA, 3);
  const size = pl ? 18 : d.big ? 17 : 13;
  const col = pl ? '#f2b4bc' : d.weak ? 'rgba(196,204,216,.8)' : d.big ? '#ffffff' : '#e8e6e0';
  const sp = size * (0.12 + (1 - ease) * 0.35), y = sy - age * 22, text = (pl ? '−' : '') + d.v;
  c.save(); c.globalAlpha = Math.min(inA, a * 2.2);
  c.font = `300 ${size}px ${FONT_UI}`; c.textAlign = 'center'; c.textBaseline = 'middle';
  c.shadowColor = 'rgba(8,10,16,.95)'; c.shadowBlur = 6;   // 白い床でも読めるように、やわらかな暗がり（2度重ねる）
  c.fillStyle = col;
  for (let n = 0; n < 2; n++) { if (typeof drawSpaced === 'function') drawSpaced(c, text, sx, y, sp); else c.fillText(text, sx, y); }
  c.shadowBlur = 0;
  if (d.big || pl) {   // 大きな一撃と、受けた傷には、下に細い線とひし形
    const w = (size * 0.9 + text.length * size * 0.35) * ease;
    c.fillStyle = pl ? '#e07a86' : 'rgba(236,235,232,.85)'; c.fillRect(sx - w / 2, y + size * 0.72, w, 1);
    c.save(); c.translate(sx, y + size * 0.72 + 0.5); c.rotate(Math.PI / 4); c.fillRect(-1.6, -1.6, 3.2, 3.2); c.restore();
  }
  c.restore();
}

function drawLeoTop(c, p) {
  const blink = p.inv > 0 && p.dodge <= 0 && Math.floor(H.t * 20) % 2;
  c.save(); c.translate(p.x, p.y); c.globalAlpha = blink ? 0.5 : 1;
  // 回避の準備（足もとの輪）
  if (p.dodgeCd > 0) {
    c.strokeStyle = 'rgba(111,216,255,.6)'; c.lineWidth = 2.5;
    c.beginPath(); c.arc(0, 0, 20, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - p.dodgeCd / (p.dodgeMax || DODGE.cool + DODGE.time))); c.stroke();
  }
  if (rushCooling() && H.rush <= 0) {   // ラッシュの冷え（外側の細い輪）
    c.strokeStyle = 'rgba(143,230,255,.7)'; c.lineWidth = 1.2;
    c.beginPath(); c.arc(0, 0, 26, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - (H.rushNext - H.t) / RUSH.cool)); c.stroke();
  }
  const f = p.face;
  // 武器
  if (p.weapon === 'blade') {
    const a = p.swing > 0 ? p.swingFace + (0.18 - p.swing) / 0.18 * 2 - 1 : f + 0.9;
    c.strokeStyle = '#8ff0ff'; c.shadowColor = '#3fd8ff'; c.shadowBlur = 10; c.lineWidth = 4; c.lineCap = 'round';
    c.beginPath(); c.moveTo(Math.cos(a) * 10, Math.sin(a) * 10); c.lineTo(Math.cos(a) * 34, Math.sin(a) * 34); c.stroke(); c.shadowBlur = 0;
  } else {
    c.fillStyle = '#2a2f3a'; c.save(); c.rotate(f); c.fillRect(8, 3, 18, 6); c.fillStyle = '#ffd36b'; c.fillRect(24, 4, 3, 4); c.restore();
  }
  // 体（青い外套）と頭（黒髪）
  c.fillStyle = '#2f5fae'; c.beginPath(); c.arc(0, 0, 12, 0, 7); c.fill();
  c.strokeStyle = '#c9a24a'; c.lineWidth = 1.5; c.beginPath(); c.arc(0, 0, 12, f + 2.2, f + 4.1); c.stroke();
  c.fillStyle = '#f3dccb'; c.beginPath(); c.arc(Math.cos(f) * 3, Math.sin(f) * 3, 8.5, 0, 7); c.fill();
  c.fillStyle = '#1d2230'; c.beginPath(); c.arc(-Math.cos(f) * 1.5, -Math.sin(f) * 1.5, 9, 0, 7); c.fill();
  c.restore(); c.globalAlpha = 1;
  // 切り替えた直後の武器名
  if (p.swapT > 0) {
    c.globalAlpha = p.swapT / 0.5; c.strokeStyle = p.weapon === 'blade' ? '#7fe8ff' : '#ffd36b'; c.lineWidth = 3;
    c.beginPath(); c.arc(p.x, p.y, 26 + (0.5 - p.swapT) * 40, 0, 7); c.stroke(); c.globalAlpha = 1;
  }
}
function drawDroneTop(c, e) {
  c.save(); c.translate(e.x, e.y + Math.sin(e.bob) * 2);
  if (e.spawnT > 0) c.globalAlpha = 1 - e.spawnT / 0.5;
  c.fillStyle = e.hurt > 0 ? '#fff' : '#eef1f6'; c.strokeStyle = '#1a1d25'; c.lineWidth = 1;
  c.beginPath(); c.ellipse(0, 0, 16, 11, e.face, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#23262e'; c.beginPath(); c.arc(0, 0, 6.5, 0, 7); c.fill();
  c.fillStyle = e.st === 'charge' ? '#ff8090' : '#ff2240'; c.shadowColor = '#ff2240'; c.shadowBlur = e.st === 'charge' ? 16 : 7;
  c.beginPath(); c.arc(Math.cos(e.face) * 3, Math.sin(e.face) * 3, e.st === 'charge' ? 3.6 : 2.6, 0, 7); c.fill();
  c.restore();
  if (typeof eyeGlint === 'function') eyeGlint(c, e.x + Math.cos(e.face) * 3, e.y + Math.sin(e.face) * 3, 1, e);
  ohBar(c, e);
}
function drawDroidTop(c, e) {
  c.save(); c.translate(e.x, e.y);
  if (e.spawnT > 0) c.globalAlpha = 1 - e.spawnT / 0.5;
  const f = e.face;
  // 障壁（レーザー型への対策）
  if (OEDEN.is('laser')) { c.strokeStyle = 'rgba(160,220,255,.85)'; c.lineWidth = 3; c.beginPath(); c.arc(0, 0, e.r + 8, f - 1.1, f + 1.1); c.stroke(); }
  // 刃の腕
  const hot = e.st === 'windup' || e.st === 'strike';
  c.strokeStyle = hot ? '#ff3b4e' : '#2a2d36'; c.lineWidth = 3; c.lineCap = 'round';
  const aa = f + (e.st === 'windup' ? -1.2 : e.st === 'strike' ? 0.8 : 0.5);
  c.beginPath(); c.moveTo(Math.cos(aa) * 10, Math.sin(aa) * 10); c.lineTo(Math.cos(aa) * 28, Math.sin(aa) * 28); c.stroke();
  c.fillStyle = e.hurt > 0 ? '#fff' : '#eef1f5'; c.strokeStyle = '#1a1d25'; c.lineWidth = 1;
  c.beginPath(); c.arc(0, 0, e.r, 0, 7); c.fill(); c.stroke();
  c.fillStyle = '#22252d'; c.beginPath(); c.arc(0, 0, 7, 0, 7); c.fill();
  c.strokeStyle = '#ff2240'; c.shadowColor = '#ff2240'; c.shadowBlur = 8; c.lineWidth = 2.5;
  c.beginPath(); c.arc(0, 0, e.r - 4, f - 0.45, f + 0.45); c.stroke();
  c.restore();
  if (typeof eyeGlint === 'function') eyeGlint(c, e.x + Math.cos(f) * (e.r - 4), e.y + Math.sin(f) * (e.r - 4), 1, e);
  if (e.st === 'windup') { c.font = '900 16px sans-serif'; c.textAlign = 'center'; c.fillStyle = '#ffd23b'; c.fillText('!', e.x, e.y - e.r - 24); }
  ohBar(c, e);
}
function drawBossTop(c, e) {
  const K = bossK(e);
  c.save();
  if (e.st === 'sweep') { const k = 1 - e.t / (BOSS.sweep.windup * K); c.fillStyle = `rgba(255,40,60,${0.12 + k * 0.28})`; c.beginPath(); c.moveTo(e.x, e.y); c.arc(e.x, e.y, BOSS.sweep.reach + 10, e.face - BOSS.sweep.arc, e.face + BOSS.sweep.arc); c.closePath(); c.fill(); }
  if (e.st === 'aim' || e.st === 'dash') {
    const fx = Math.cos(e.face), fy = Math.sin(e.face), w = e.r + 6, L = BOSS.dash.speed * BOSS.dash.time;
    c.fillStyle = 'rgba(255,40,60,.2)'; c.beginPath(); c.moveTo(e.x - fy * w, e.y + fx * w); c.lineTo(e.x + fx * L - fy * w, e.y + fy * L + fx * w);
    c.lineTo(e.x + fx * L + fy * w, e.y + fy * L - fx * w); c.lineTo(e.x + fy * w, e.y - fx * w); c.closePath(); c.fill();
  }
  for (const s of e.stomps) if (!s.done) { const k = 1 - Math.max(0, s.t) / s.life; c.fillStyle = `rgba(255,40,60,${0.12 + k * 0.25})`; c.beginPath(); c.arc(s.x, s.y, BOSS.stomp.r * k, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,40,60,.8)'; c.lineWidth = 2; c.beginPath(); c.arc(s.x, s.y, BOSS.stomp.r, 0, 7); c.stroke(); }
  c.restore();
  c.save(); c.translate(e.x, e.y);
  c.fillStyle = e.hurt > 0 ? '#fff' : e.phase === 2 ? '#3a3f4c' : '#eef1f6'; c.strokeStyle = '#1a1d25'; c.lineWidth = 2;
  c.beginPath(); c.arc(0, 0, e.r, 0, 7); c.fill(); c.stroke();
  const hot = e.st === 'sweep' || e.st === 'sweepHit', ba = e.face + (e.st === 'sweep' ? 1.7 : e.st === 'sweepHit' ? -1.3 : 0.5);
  c.strokeStyle = hot ? '#ff3b4e' : '#2a2d36'; c.lineWidth = 6; c.lineCap = 'round';
  c.beginPath(); c.moveTo(Math.cos(ba) * e.r, Math.sin(ba) * e.r); c.lineTo(Math.cos(ba) * (e.r + 70), Math.sin(ba) * (e.r + 70)); c.stroke();
  c.fillStyle = e.st === 'stun' ? '#5a1018' : '#ff2240'; c.shadowColor = '#ff2240'; c.shadowBlur = 12;
  c.beginPath(); c.arc(Math.cos(e.face) * 16, Math.sin(e.face) * 16, 8, 0, 7); c.fill();
  c.restore();
  eyeGlint(c, e.x + Math.cos(e.face) * 16, e.y + Math.sin(e.face) * 16, 1.6, e);
}
function ohBar(c, e) {
  if (e.hp >= e.maxhp) return;
  c.fillStyle = 'rgba(0,0,0,.55)'; c.fillRect(e.x - 15, e.y + e.r + 5, 30, 4);
  c.fillStyle = '#ff5a6a'; c.fillRect(e.x - 15, e.y + e.r + 5, 30 * Math.max(0, e.hp / e.maxhp), 4);
}

// ラッシュ中の画面：青く沈んだ色、まわりの暗がり、残り時間の棒と連撃の数（画面の座標で描く）
function drawRush(c) {
  if (!(H.rush > 0)) return;
  const k = Math.min(1, H.rush / RUSH.endT), T = H.t;
  c.save();
  c.fillStyle = `rgba(40,90,200,${0.16 * k})`; c.fillRect(0, 0, OW, OH);
  const g = c.createRadialGradient(OW / 2, OH / 2, Math.min(OW, OH) * 0.3, OW / 2, OH / 2, Math.max(OW, OH) * 0.75);
  g.addColorStop(0, 'rgba(10,20,60,0)'); g.addColorStop(1, `rgba(10,20,60,${0.55 * k})`);
  c.fillStyle = g; c.fillRect(0, 0, OW, OH);
  // 残り時間：細い白銀の線。両端に小さなひし形
  const w = OW * 0.5, x = (OW - w) / 2, y = OH * 0.7, r = H.rush / (H.rushMax || RUSH.time);
  c.globalAlpha = k;
  c.fillStyle = 'rgba(8,10,16,.45)'; c.fillRect(x, y, w, 1);
  c.fillStyle = '#ecebe8'; c.shadowColor = 'rgba(236,235,232,.6)'; c.shadowBlur = 6; c.fillRect(x + w * (1 - r) / 2, y, w * r, 1); c.shadowBlur = 0;
  for (const dx of [x - 6, x + w + 6]) { c.save(); c.translate(dx, y + 0.5); c.rotate(Math.PI / 4); c.fillRect(-2, -2, 4, 4); c.restore(); }
  c.restore();
  // 文字：戦闘中の文字と同じ意匠（oh_fx.js）
  // 「STILLNESS」の文字が消えるまでは出さない
  if (typeof drawBattleText === 'function' && !(H.rushWait > 0)) {   // ためが終わったら出す
    const lz = H.pl.weapon !== 'blade';   // レーザーは照準を刻む
    const q = lz ? (H.rushHits > 0 ? { text: 'MARK ' + H.rushHits + ' / ' + rushCap(), sub: tr('終わりに一斉に撃つ'), col: '#bfe9ff' } : { text: 'MARK', sub: tr('タップで照準を刻む'), col: '#bfe9ff' })
      : H.rushHits > 0 ? { text: 'CHAIN ' + H.rushHits + ' / ' + rushCap(), sub: tr('{0} 連撃', H.rushHits), col: '#e8d9a8' } : { text: 'STRIKE', sub: tr('タップで連打'), col: '#bfe9ff' };
    q.still = k;   // 出てくる動きはなく、ラッシュの終わりに合わせて消える
    drawBattleText(c, OW / 2, y - 30, q, 15);
  }
}
