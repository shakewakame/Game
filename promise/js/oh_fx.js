// 戦闘の演出：撃破の光と爆発、パーツ取得の幾何学、スロー突入の「プチュン」、戦闘中の文字
// 世界観：静か・寂しい・儚い・美しい。白銀の細い線と、小さな粒と、幾何学の破片で描く
// oh_draw3.js の後に読む（P3・pathCircle・octx を使う）
'use strict';

const FXC = {
  silver: '#eef3f8',          // 白銀（線と光の芯）
  steel: 'rgba(40,52,70,',    // 白い床の上でも線が見えるように、下に敷く暗い鋼色（あとに透明度を足す）
  kill: { flash: 0.12, delay: 0.06, shards: 9, dust: 14, ring: 46 },          // ふつうの敵
  boss: { flash: 0.45, delay: 0.38, shards: 46, dust: 80, ring: 150, rays: 10 }, // ボス
};
let FX_LATER = [];   // 少しあとに起こす演出 { t, fn }
const CUT = { t: 0, life: 0.34, sx: 0, sy: 0 };   // スロー突入（画面ぜんたい）
let WHITE = 0;       // 画面の白い光（ボス撃破）

// ---------- 更新（ohUpdate のあとに呼ぶ） ----------
const _ohUpdate = ohUpdate;
ohUpdate = function (rdt) {
  _ohUpdate(rdt);
  for (const l of FX_LATER) { l.t -= rdt; if (l.t <= 0 && !l.done) { l.done = true; l.fn(); } }
  FX_LATER = FX_LATER.filter(l => !l.done);
  for (const f of H.fx) if (f.vz !== undefined) {   // 宙を舞う破片と粒：重さで落ちて、床で少し跳ねる
    f.z += f.vz * rdt; f.vz -= (f.g || 420) * rdt; f.rot += f.vr * rdt;
    if (f.z < 1) { f.z = 1; f.vz = Math.abs(f.vz) * 0.25; }
  }
  if (H.bossDown > 0) {   // ボスを倒したあとは、残りの敵もすぐ砕け、レオはもう傷つかない
    for (const e of H.enemies) if (e.hp > 0 && e.kind !== 'boss') { e.hp = 0; killFx(e); }
    H.enemies = H.enemies.filter(e => e.hp > 0); H.shots = H.shots.filter(s => s.from !== 'en'); H.pl.inv = Math.max(H.pl.inv, 0.5);
  }
  CUT.t = Math.max(0, CUT.t - rdt); WHITE = Math.max(0, WHITE - rdt * 1.4);
};
const _ohNew = ohNew;
ohNew = function () { _ohNew(); FX_LATER = []; CUT.t = 0; WHITE = 0; };

// ---------- 撃破：一瞬光って、そのあと砕ける ----------
function killFx(e, boss = false) {
  const C = boss ? FXC.boss : FXC.kill, z = boss ? 46 : e.kind === 'drone' ? 34 : 30, x = e.x, y = e.y;
  H.fx.push({ k: 'kflash', x, y, z, r: (e.r || 16) * (boss ? 3.2 : 2.2), t: C.flash, life: C.flash });
  if (boss) {   // ボス：光が三度ふくらんでから、大きく砕ける
    for (let i = 1; i <= 2; i++) FX_LATER.push({ t: i * 0.12, fn: () => H.fx.push({ k: 'kflash', x, y, z, r: e.r * (3 + i), t: 0.2, life: 0.2 }) });
  }
  FX_LATER.push({ t: C.delay, fn: () => {
    for (let i = 0; i < C.shards; i++) {
      const a = rr(0, 6.28), s = rr(90, boss ? 420 : 260);
      H.fx.push({ k: 'shard', x, y, z: z + rr(-6, 6), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rr(60, boss ? 360 : 220), g: 520,
        rot: rr(0, 6.28), vr: rr(-14, 14), sz: rr(3, boss ? 9 : 6), tri: rnd() < 0.5, t: rr(0.5, 0.9) * (boss ? 1.6 : 1), life: boss ? 1.4 : 0.9 });
    }
    for (let i = 0; i < C.dust; i++) {
      const a = rr(0, 6.28), s = rr(40, boss ? 300 : 180);
      H.fx.push({ k: 'dust', x, y, z: z + rr(-8, 8), vx: Math.cos(a) * s, vy: Math.sin(a) * s, vz: rr(-40, boss ? 260 : 160), g: 90,
        rot: 0, vr: 0, t: rr(0.4, 1.0) * (boss ? 1.8 : 1), life: boss ? 1.8 : 1 });
    }
    H.fx.push({ k: 'kring', x, y, r: C.ring, t: boss ? 0.9 : 0.45, life: boss ? 0.9 : 0.45 });
    H.fx.push({ k: 'kring', x, y, r: C.ring * 0.55, t: boss ? 0.6 : 0.3, life: boss ? 0.6 : 0.3, thin: 1 });
    if (boss) {
      for (let i = 0; i < 3; i++) H.fx.push({ k: 'kring', x, y, r: C.ring * (1.4 + i * 0.6), t: 1.1 + i * 0.25, life: 1.1 + i * 0.25, thin: 1 });
      H.fx.push({ k: 'rays', x, y, z, n: C.rays, rot: rr(0, 1), t: 1.1, life: 1.1 });
      WHITE = 0.75; H.shake = Math.max(H.shake, 14);
      SFX.shatter(true);
    } else SFX.shatter(false);
  } });
}

// ---------- パーツ取得：レオの足もとに、ひし形と円環と光の線が一瞬ひらく ----------
function pickFx() {
  const f = H.fx.find(f => f.k === 'pick' && f.t > f.life - 0.12);
  if (f) { f.n = Math.min(3, f.n + 1); return; }   // 一度にたくさん拾っても、重ねすぎない
  H.fx.push({ k: 'pick', t: 0.5, life: 0.5, n: 1, rot: rr(0, 0.8) });
}

// ---------- スロー突入：空間が一瞬「プチュン」と断ち切られる ----------
function cutFx() {
  const p = H.pl, q = P3(p.x, p.y, 22);
  CUT.t = CUT.life; CUT.sx = q.x; CUT.sy = q.y;
  // 画面がきゅっと縮んで、すぐ戻る
  ocv.style.transition = 'none'; ocv.style.transform = 'scale(.955)';
  requestAnimationFrame(() => requestAnimationFrame(() => { ocv.style.transition = 'transform .24s cubic-bezier(.2,.9,.3,1.2)'; ocv.style.transform = ''; }));
  SFX.cut();
}

// ---------- 音 ----------
SFX.shatter = function (big) {   // 硝子のように、細かく砕ける音
  noise(big ? 0.7 : 0.22, big ? 0.35 : 0.22, big ? 3800 : 5200, 1.4);
  tone('triangle', big ? 2600 : 3400, big ? 1900 : 3000, big ? 0.6 : 0.16, big ? 0.1 : 0.06);
  if (big) { tone('sine', 1300, 1250, 1.6, 0.08, 0.1); tone('sine', 1950, 1900, 1.4, 0.05, 0.18); }
};
SFX.cut = function () {          // プ：高い一瞬 → チュン：鋭く落ちて切れる
  tone('square', 3200, 3200, 0.012, 0.05);
  tone('sine', 2400, 90, 0.11, 0.24, 0.014);
  noise(0.05, 0.35, 6500, 3, 0.014);
};

// ---------- 描く：地面の上（足もとの輪） ----------
function strokeSilver(c, w, alpha, draw) {   // 暗い鋼色を下に敷いて、上に白銀の細い線
  c.globalAlpha = alpha;
  c.strokeStyle = FXC.steel + '.35)'; c.lineWidth = w + 1.6; draw(); c.stroke();
  c.strokeStyle = FXC.silver; c.lineWidth = w; draw(); c.stroke();
}
function drawFxGround3(c) {
  const p = H.pl;
  for (const f of H.fx) {
    const a = Math.max(0, f.t / f.life), u = 1 - a;
    if (f.k === 'kring') {
      const r = f.r * (1 - Math.pow(a, 3)) + 4;
      strokeSilver(c, f.thin ? 0.7 : 1.1, a * 0.9, () => pathCircle(c, f.x, f.y, 1, r));
    } else if (f.k === 'pick' && !p.dead) {
      const e = 1 - Math.pow(a, 2.2), al = a * (0.55 + f.n * 0.15);
      strokeSilver(c, 0.9, al, () => pathCircle(c, p.x, p.y, 1, 12 + e * 30));
      strokeSilver(c, 0.6, al * 0.7, () => pathCircle(c, p.x, p.y, 1, 8 + e * 46, f.rot, f.rot + 4.4));
    }
  }
  c.globalAlpha = 1;
}

// ---------- 描く：宙（光・破片・粒・取得の幾何学） ----------
function drawFx3(c, f, a) {
  const u = 1 - a;
  if (f.k === 'kflash') {   // 撃破の瞬間：白い光が一瞬ふくらむ
    const q = P3(f.x, f.y, f.z), r = f.r * q.s * (0.7 + u * 0.6);
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
    g.addColorStop(0, `rgba(255,255,255,${0.95 * a})`); g.addColorStop(0.35, `rgba(225,238,255,${0.55 * a})`); g.addColorStop(1, 'rgba(200,220,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fill();
    c.strokeStyle = `rgba(255,255,255,${a})`; c.lineWidth = 1;   // 十字の細い光
    c.beginPath(); c.moveTo(q.x - r * 1.5, q.y); c.lineTo(q.x + r * 1.5, q.y); c.moveTo(q.x, q.y - r * 0.9); c.lineTo(q.x, q.y + r * 0.9); c.stroke();
    c.restore();
  } else if (f.k === 'shard') {   // 幾何学の破片：三角とひし形。回りながら散って、落ちる
    const q = P3(f.x, f.y, f.z), s = f.sz * q.s, al = Math.min(1, a * 1.6);
    c.save(); c.translate(q.x, q.y); c.rotate(f.rot); c.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(f.rot * 0.7)));
    c.beginPath();
    if (f.tri) { c.moveTo(0, -s); c.lineTo(s * 0.86, s * 0.5); c.lineTo(-s * 0.86, s * 0.5); }
    else { c.moveTo(0, -s * 1.3); c.lineTo(s * 0.6, 0); c.lineTo(0, s * 1.3); c.lineTo(-s * 0.6, 0); }
    c.closePath();
    c.globalAlpha = al * 0.85; c.fillStyle = 'rgba(232,240,250,.9)'; c.fill();
    c.globalAlpha = al; c.strokeStyle = FXC.steel + '.7)'; c.lineWidth = 0.8; c.stroke();
    c.restore();
  } else if (f.k === 'dust') {    // 光の粒：ふわりと舞って消える
    const q = P3(f.x, f.y, f.z), r = Math.max(0.8, 1.6 * q.s);
    c.globalAlpha = Math.min(1, a * 1.4) * (0.6 + 0.4 * Math.sin(f.t * 40 + f.x));
    c.fillStyle = FXC.steel + '.5)'; c.beginPath(); c.arc(q.x, q.y, r + 0.9, 0, 7); c.fill();
    c.fillStyle = '#ffffff'; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fill();
  } else if (f.k === 'rays') {    // ボス：細く長い光の筋が、ゆっくり回って消える
    const q = P3(f.x, f.y, f.z), L = (120 + u * 260) * q.s;
    c.save(); c.globalCompositeOperation = 'lighter'; c.globalAlpha = a * 0.8; c.strokeStyle = '#ffffff';
    for (let i = 0; i < f.n; i++) {
      const ang = f.rot + u * 0.5 + i * Math.PI * 2 / f.n, l = L * (i % 2 ? 0.6 : 1);
      c.lineWidth = i % 2 ? 0.6 : 1.2;
      c.beginPath(); c.moveTo(q.x + Math.cos(ang) * 18 * q.s, q.y + Math.sin(ang) * 18 * q.s); c.lineTo(q.x + Math.cos(ang) * l, q.y + Math.sin(ang) * l * 0.8); c.stroke();
    }
    c.restore();
  } else if (f.k === 'pick' && !H.pl.dead) {   // 取得：ひし形・円環・光の線が、一瞬ひらいて消える
    const p = H.pl, q = P3(p.x, p.y, 24), s = q.s, e = 1 - Math.pow(a, 2.4), al = a * (0.6 + f.n * 0.13);
    const d = (10 + e * 22) * s, R = (6 + e * 30) * s;
    const dia = () => { c.beginPath(); for (let i = 0; i < 4; i++) { const g = f.rot + e * 0.7 + i * Math.PI / 2; c.lineTo(q.x + Math.cos(g) * d, q.y + Math.sin(g) * d * 0.9); } c.closePath(); };
    strokeSilver(c, 0.9, al, dia);
    strokeSilver(c, 0.6, al * 0.75, () => { c.beginPath(); c.arc(q.x, q.y, R, f.rot, f.rot + 5.2); });
    // 細い光の線（6本）
    strokeSilver(c, 0.6, al, () => { c.beginPath(); for (let i = 0; i < 6; i++) { const g = f.rot + 0.26 + i * Math.PI / 3, r0 = (8 + e * 22) * s, r1 = (12 + e * 44) * s; c.moveTo(q.x + Math.cos(g) * r0, q.y + Math.sin(g) * r0 * 0.9); c.lineTo(q.x + Math.cos(g) * r1, q.y + Math.sin(g) * r1 * 0.9); } });
    c.globalAlpha = al; c.fillStyle = '#fff';
    for (let i = 0; i < 4; i++) { const g = f.rot + e * 0.7 + i * Math.PI / 2; c.fillRect(q.x + Math.cos(g) * d - 1, q.y + Math.sin(g) * d * 0.9 - 1, 2, 2); }
  }
  c.globalAlpha = 1;
}

// ---------- 描く：画面ぜんたい（スロー突入の切断・ボス撃破の白） ----------
function drawFxScreen(c) {
  if (CUT.t > 0) {
    const a = CUT.t / CUT.life, u = 1 - a, X = CUT.sx, Y = CUT.sy;
    // 断ち切り：レオの高さで画面が横に裂けて、上下が少しずれる（最初の一瞬だけ）
    if (u < 0.32) {
      const k = 1 - u / 0.32, off = 9 * k * ODPR, yy = Math.round(Y * ODPR);
      c.save(); c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(ocv, 0, 0, ocv.width, yy, -off, 0, ocv.width, yy);
      c.drawImage(ocv, 0, yy, ocv.width, ocv.height - yy, off, yy, ocv.width, ocv.height - yy);
      c.restore();
      c.fillStyle = `rgba(255,255,255,${0.5 * k * k})`; c.fillRect(0, 0, OW, OH);   // 白銀の閃光
      c.save(); c.globalCompositeOperation = 'lighter';
      const g = c.createLinearGradient(0, 0, OW, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, `rgba(255,255,255,${k})`); g.addColorStop(1, 'rgba(255,255,255,0)');
      c.fillStyle = g; c.fillRect(0, Y - 1, OW, 2); c.fillRect(0, Y - 4 * k, OW, 8 * k * 0.25);
      c.restore();
    }
    // 幾何学の歪み：大きなひし形と円環が、レオへ吸いこまれるように縮む
    const e = Math.pow(u, 0.6), big = Math.hypot(OW, OH);
    c.save(); c.strokeStyle = FXC.silver;
    for (let i = 0; i < 3; i++) {
      const r = big * (1 - e) * (0.35 + i * 0.22) + 6;
      c.globalAlpha = a * (0.7 - i * 0.18); c.lineWidth = 1;
      c.beginPath(); c.moveTo(X, Y - r); c.lineTo(X + r, Y); c.lineTo(X, Y + r); c.lineTo(X - r, Y); c.closePath(); c.stroke();
      if (i === 1) { c.beginPath(); c.arc(X, Y, r * 0.8, 0, 7); c.stroke(); }
    }
    // 集まる光の線
    c.globalAlpha = a * 0.8; c.lineWidth = 0.8; c.beginPath();
    for (let i = 0; i < 12; i++) { const g = i * Math.PI / 6 + 0.13, r0 = big * 0.6 * (1 - e) + 14, r1 = r0 + 40 * a; c.moveTo(X + Math.cos(g) * r0, Y + Math.sin(g) * r0); c.lineTo(X + Math.cos(g) * r1, Y + Math.sin(g) * r1); }
    c.stroke(); c.restore();
  }
  if (WHITE > 0) { c.fillStyle = `rgba(245,248,255,${Math.min(0.8, WHITE)})`; c.fillRect(0, 0, OW, OH); }
}

// ---------- 戦闘中の文字：細い英字・広い字間・下に細い線とひし形 ----------
// q：{ text（英語の見出し）, sub（小さな説明。言語に合わせる）, col（線の色の差し色）, t, life }
function spacedW(c, s, sp) { let w = 0; for (const ch of s) w += c.measureText(ch).width + sp; return w - sp; }
function drawSpaced(c, s, x, y, sp) {   // 字間を広げて、まん中ぞろえで描く
  let cx = x - spacedW(c, s, sp) / 2;
  for (const ch of s) { const w = c.measureText(ch).width; c.fillText(ch, cx + w / 2, y); cx += w + sp; }
}
function drawBattleText(c, x, y, q, size = 14) {
  const age = q.life - q.t, inA = q.still !== undefined ? 1 : Math.min(1, age / 0.22), outA = q.still !== undefined ? q.still : Math.min(1, q.t / Math.min(0.4, q.life * 0.4));
  const al = Math.min(inA, outA), ease = 1 - Math.pow(1 - inA, 3);
  const sp = size * (0.34 + (1 - ease) * 0.45);   // あらわれるとき、字間がひろがった所から静かに締まる
  c.save(); c.textAlign = 'center'; c.textBaseline = 'middle';
  c.font = `300 ${size}px ${FONT_UI}`;
  const tw = spacedW(c, q.text, sp), hw = tw / 2 + 26;
  // 帯：左右が消えていく、薄い暗がり（白い床の上でも読める）
  const g = c.createLinearGradient(x - hw - 10, 0, x + hw + 10, 0);
  g.addColorStop(0, 'rgba(8,10,16,0)'); g.addColorStop(0.25, `rgba(8,10,16,${0.5 * al})`); g.addColorStop(0.75, `rgba(8,10,16,${0.5 * al})`); g.addColorStop(1, 'rgba(8,10,16,0)');
  c.fillStyle = g; c.fillRect(x - hw - 10, y - size * 0.95, hw * 2 + 20, size * (q.sub ? 3.5 : 2.1));
  // 見出し
  c.globalAlpha = al; c.fillStyle = '#ecebe8'; c.shadowColor = 'rgba(236,235,232,.45)'; c.shadowBlur = 4;
  drawSpaced(c, q.text, x, y, sp); c.shadowBlur = 0;
  // 細い線（中央から伸びる）と、まん中の小さなひし形・両端の点
  const ly = y + size * 0.85, lw = (tw / 2 + 14) * ease, col = q.col || '#ecebe8';
  const lg = c.createLinearGradient(x - lw, 0, x + lw, 0);
  lg.addColorStop(0, 'rgba(236,235,232,0)'); lg.addColorStop(0.5, col); lg.addColorStop(1, 'rgba(236,235,232,0)');
  c.fillStyle = lg; c.fillRect(x - lw, ly, lw * 2, 1);
  c.fillStyle = col; c.save(); c.translate(x, ly + 0.5); c.rotate(Math.PI / 4); c.fillRect(-2, -2, 4, 4); c.restore();
  c.fillStyle = 'rgba(236,235,232,.7)'; c.fillRect(x - lw - 3, ly - 0.5, 2, 2); c.fillRect(x + lw + 1, ly - 0.5, 2, 2);
  if (q.sub) { c.font = `300 ${Math.round(size * 0.68)}px ${FONT_UI}`; c.fillStyle = 'rgba(214,218,226,.9)'; drawSpaced(c, q.sub, x, ly + size * 1.15, size * 0.12); }
  c.restore();
}
function drawPops3(c) {
  for (const q of H.pops) { const v = P3(q.x, q.y, 56); drawBattleText(c, v.x, v.y, q, q.big ? 17 : 13); }
}
