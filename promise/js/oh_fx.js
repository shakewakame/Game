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
  updateBullets(rdt);
  for (const l of FX_LATER) { l.t -= rdt; if (l.t <= 0 && !l.done) { l.done = true; l.fn(); } }
  FX_LATER = FX_LATER.filter(l => !l.done);
  for (const f of H.fx) if (f.k === 'part' && f.mag) { (f.tr = f.tr || []).push({ x: f.x, y: f.y }); if (f.tr.length > 7) f.tr.shift(); }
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

// ---------- パーツ取得：光の粒が胸に溶けこみ、蛍のように静かに昇って消える ----------
// 吸い寄せられるパーツには、細い光の尾がつく（描くのは drawFx3）
function pickFx() {
  const young = H.fx.find(f => f.k === 'glow' && f.t > f.life - 0.12);
  if (!young) H.fx.push({ k: 'glow', t: 0.4, life: 0.4 });
  else young.t = young.life;   // 続けて拾うあいだは、胸の光が保たれる
  const n = H.fx.filter(f => f.k === 'mote').length;
  if (n > 18) return;
  for (let i = 0; i < (young ? 1 : 2); i++) {
    const a = rr(0, 6.28), r = rr(4, 12), life = rr(1.0, 1.6);
    H.fx.push({ k: 'mote', x: H.pl.x + Math.cos(a) * r, y: H.pl.y + Math.sin(a) * r, z: rr(16, 30), vz: rr(18, 30), g: -8, rot: 0, vr: 0,
      ph: rr(0, 6.28), sw: rr(4, 9), t: life, life });
  }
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
  drawOpen(c);
  for (const f of H.fx) {
    const a = Math.max(0, f.t / f.life), u = 1 - a;
    if (f.k === 'kring') {
      const r = f.r * (1 - Math.pow(a, 3)) + 4;
      strokeSilver(c, f.thin ? 0.7 : 1.1, a * 0.9, () => pathCircle(c, f.x, f.y, 1, r));
    }
  }
  c.globalAlpha = 1;
}

// ---------- 描く：宙（光・破片・粒・取得の幾何学） ----------
function drawFx3(c, f, a) {
  const u = 1 - a;
  if (f.k === 'beam' || f.k === 'mline') { drawBeam(c, f, a); return; }
  if (f.k === 'hbul') { drawBullet(c, f); return; }
  if (f.k === 'orb') { drawOrb(c, f, f.t < 0.2 ? f.t / 0.2 : 1); return; }
  if (f.k === 'bcut') { drawBossCut(c, f, a); return; }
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
  } else if (f.k === 'glow' && !H.pl.dead) {   // 胸に溶ける、やわらかな光
    const q = P3(H.pl.x, H.pl.y, 24), r = (14 + u * 10) * q.s;
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r);
    g.addColorStop(0, `rgba(235,248,255,${0.55 * a})`); g.addColorStop(0.4, `rgba(170,225,255,${0.22 * a})`); g.addColorStop(1, 'rgba(150,210,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r, 0, 7); c.fill(); c.restore();
  } else if (f.k === 'mote') {   // 蛍のような光の粒：ゆらぎながら昇り、ゆっくり消える
    const sway = Math.sin(f.ph + (f.life - f.t) * 3.2) * f.sw;
    const q = P3(f.x + sway, f.y, f.z), s = q.s;
    const al = Math.min(1, (f.life - f.t) / 0.15) * Math.pow(a, 0.7) * (0.75 + 0.25 * Math.sin(f.ph * 3 + f.t * 9));
    c.save(); c.globalCompositeOperation = 'lighter';
    const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, 6 * s);
    g.addColorStop(0, `rgba(225,245,255,${0.6 * al})`); g.addColorStop(1, 'rgba(160,215,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, 6 * s, 0, 7); c.fill(); c.restore();
    c.globalAlpha = al; c.fillStyle = FXC.steel + '.45)'; c.beginPath(); c.arc(q.x, q.y, 2.4 * s, 0, 7); c.fill();
    c.fillStyle = '#f4fbff'; c.beginPath(); c.arc(q.x, q.y, 1.6 * s, 0, 7); c.fill();
  } else if (f.k === 'part' && f.tr && f.tr.length > 1) {   // 吸い寄せられるパーツの、細い光の尾
    c.lineCap = 'round';
    for (let i = 1; i < f.tr.length; i++) {
      const A = P3(f.tr[i - 1].x, f.tr[i - 1].y, 6), B = P3(f.tr[i].x, f.tr[i].y, 6), k = i / f.tr.length;
      c.globalAlpha = k * 0.7; c.strokeStyle = 'rgba(200,235,255,1)'; c.lineWidth = 2.2 * k * B.s;
      c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
    }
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
  drawEnd(c);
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

// ---------- 戦いの終わり：すぐ結果へ切り替えず、短い演出をはさむ ----------
// kind：'clear'（ステージ・サバイバー）/ 'boss'（ボスはすでに砕ける演出があるので、短く）/ 'dead'
const END = { on: false, t: 0, life: 0, kind: '', text: '', sub: '' };
function endFx(kind, text, sub) {
  Object.assign(END, { on: true, t: 0, life: kind === 'boss' ? 0.8 : kind === 'dead' ? 1.7 : 2.1, kind, text, sub });
  if (kind === 'clear') {   // 残りの敵は、静かにすべて砕ける。弾も消える
    H.enemies.forEach((e, i) => FX_LATER.push({ t: 0.05 + i * 0.06, fn: () => killFx(e) }));
    H.enemies = []; H.shots = [];
    WHITE = 0.35;
    tone('sine', 880, 880, 1.6, 0.06); tone('sine', 1320, 1320, 1.4, 0.05, 0.12); tone('sine', 1760, 1760, 1.2, 0.035, 0.24);   // 澄んだ和音
  } else if (kind === 'dead') tone('sine', 330, 160, 1.4, 0.12);
}
// 終わりの演出のあいだの更新（ゲームは止まり、演出だけが進む）
function ohEndUpdate(rdt) {
  END.t += rdt;
  for (const f of H.fx) { f.t -= rdt; if (f.vx !== undefined) { f.x += f.vx * rdt; f.y += f.vy * rdt; f.vx *= 0.9; f.vy *= 0.9; } }
  H.fx = H.fx.filter(f => f.t > 0);
  for (const q of H.pops) { q.t -= rdt; q.y -= rdt * 26; } H.pops = H.pops.filter(q => q.t > 0);
  for (const d of H.dmgs) d.t -= rdt; H.dmgs = H.dmgs.filter(d => d.t > 0);
  H.shake = Math.max(0, H.shake - rdt * 30); H.flash = Math.max(0, H.flash - rdt * 3);
  ohUpdate(rdt);   // H.over なので本体は止まったまま。あとから起こす演出・破片・光だけが進む
  return END.t >= END.life;
}
function drawEnd(c) {
  if (!END.on) return;
  const u = Math.min(1, END.t / END.life);
  if (END.kind === 'dead') {   // 色が沈み、まわりから暗くなる
    const g = c.createRadialGradient(OW / 2, OH / 2, Math.min(OW, OH) * 0.2, OW / 2, OH / 2, Math.max(OW, OH) * 0.7);
    g.addColorStop(0, `rgba(10,8,14,${0.25 * u})`); g.addColorStop(1, `rgba(10,8,14,${0.85 * u})`);
    c.fillStyle = g; c.fillRect(0, 0, OW, OH);
  }
  if (!END.text) return;
  // 細い線が左から右へ走り、そのあとに文字が静かにあらわれる
  const y = OH * 0.42, k = Math.min(1, END.t / 0.45), e = 1 - Math.pow(1 - k, 3);
  c.save(); c.globalCompositeOperation = END.kind === 'dead' ? 'source-over' : 'lighter';
  const lg = c.createLinearGradient(0, 0, OW, 0);
  lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(Math.max(0.01, e * 0.9), 'rgba(255,255,255,.9)'); lg.addColorStop(Math.min(1, e * 0.9 + 0.1), 'rgba(255,255,255,0)');
  c.globalAlpha = 1 - Math.max(0, (END.t - 0.6) / 0.6); if (c.globalAlpha > 0) { c.fillStyle = lg; c.fillRect(0, y - 26, OW, 1); c.fillRect(0, y + 34, OW, 1); }
  c.restore();
  if (END.t > 0.25) drawBattleText(c, OW / 2, y, { text: END.text, sub: END.sub, col: END.kind === 'dead' ? '#e07a86' : '#ecebe8', life: 99, t: 99 - (END.t - 0.25) }, 22);
}
const _ohNew2 = ohNew;
ohNew = function () { _ohNew2(); END.on = false; };

// ---------- レーザーのラッシュ：止まった世界に照準を刻み、終わりに一斉に撃つ ----------
// ブレードは「一撃ずつ、すぐ当たる」。レーザーは「刻んで、ためて、最後に一斉」
const MARK = { perMark: 18, max: 8, ring: 30, speed0: 620, speed1: 2900, accel: 9000, turn0: 10, turn1: 70, wait: 0.1, gapMax: 0.03, gapAll: 0.35,
  orbR: 46, orbSpeed: 1800 };   // orbR・orbSpeed：ボスのまわりに並ぶ球の距離と、終わりにボスへ飛ぶ速さ
// perMark：1発のダメージ（装備の倍率がかかる）。ring：レオのまわりに弾が並ぶ半径。speed・turn：放ったあと、速く・鋭く曲がって敵へ向かう
// 照準：近い敵から順に、1つずつ刻む（いちばん近い → 2番目 → … → また近い敵へ）。レオの向きは変えない
function laserMark(p) {
  const list = H.enemies.filter(e => e.spawnT <= 0 && e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) - e.r < RUSH.laserReach && (e.kind === 'boss' || (e.marks || 0) < MARK.max));
  if (!list.length) { ohPop(p.x, p.y - 30, 'NO TARGET', '#9aa6bd', 0.5); H.tapCd = 0.25; return; }
  list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  const t = list[H.rushHits % list.length];   // 1つめはいちばん近い敵、2つめは2番目…と順に
  t.marks = (t.marks || 0) + 1; t.markT = 0.25; H.rushHits++; p.lastAtk = H.t;
  if (t.kind === 'boss') {   // ボス：照準のかわりに、ボスのまわりへ光の球を1つずつ置いていく（等間隔に並びなおす）
    const ang = -Math.PI / 2 + (t.marks - 1) * 2.4;
    H.fx.push({ k: 'orb', tgt: t, i: t.marks - 1, x: t.x + Math.cos(ang) * (t.r + MARK.orbR), y: t.y + Math.sin(ang) * (t.r + MARK.orbR), z: 40, ang, go: 0, sp: 0, age: 0, born: 0, tr: [], t: 99, life: 99 });
    tone('sine', 1800 + t.marks * 120, 1800 + t.marks * 120, 0.08, 0.06); noise(0.03, 0.1, 5000, 3);
    return;
  }
  H.fx.push({ k: 'mline', x: t.x, y: t.y, t: 0.22, life: 0.22 });   // レオから印へ、細い線が一瞬
  // ラッシュのコンボ：3回目ごとの強い一刻みは、次の敵にも照準を1つ広げる（まとまった敵ほど早く刻める）
  H.rushStep = (H.rushStep || 0) + 1;
  if (H.rushStep % 3 === 0) {
    const u = list.find(e => e !== t && e.kind !== 'boss');
    if (u) { u.marks = (u.marks || 0) + 1; u.markT = 0.25; H.fx.push({ k: 'mline', x: u.x, y: u.y, t: 0.3, life: 0.3 }); }
    H.tapCd = RUSH.tapGap * RUSH.heavyGap; H.shake = Math.max(H.shake, 3); buzz(12); tone('triangle', 3200, 1600, 0.12, 0.07);
  }
  tone('sine', 2400 + Math.min(H.rushHits, 12) * 90, 2400 + Math.min(H.rushHits, 12) * 90, 0.04, 0.05); noise(0.02, 0.12, 7000, 4);
}
// 一斉射撃：スローが終わると、レオのまわりの円に弾が等間隔に並び、上から時計回りに1発ずつ放射状に放たれる。
// 放たれた弾は外へ広がってから、鋭く曲がって印の敵へ向かう（近い敵の分から順に）
function laserRelease(p, list) {
  list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  // 取りこぼさない：印を「倒すのに要る数」へ配り直す。多すぎる印は、足りない敵と、印のない近くの敵へまわす
  const need = e => Math.max(1, Math.ceil(e.hp / rushTapDmg(e)));   // 敵ごとに、倒すのに要る照準の数
  let pool = 0;
  for (const e of list) if (e.kind !== 'boss' && e.marks > need(e)) { pool += e.marks - need(e); e.marks = need(e); }
  if (pool > 0) {
    const more = H.enemies.filter(e => e.kind !== 'boss' && e.spawnT <= 0 && e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) - e.r < RUSH.laserReach + 120)
      .sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
    for (const e of more) { const k = Math.min(pool, need(e) - (e.marks || 0)); if (k > 0) { e.marks = (e.marks || 0) + k; pool -= k; if (!list.includes(e)) list.push(e); } if (!pool) break; }
    if (pool > 0) { const b = list.find(e => e.kind !== 'boss') || more[0]; if (b) b.marks += pool; }   // それでも余れば、いちばん近い敵へ重ねる
  }
  const tg = []; for (const e of list) if (e.kind !== 'boss') for (let i = 0; i < e.marks; i++) tg.push(e);
  const orbs = H.fx.filter(f => f.k === 'orb' && f.t > 0 && !f.go);
  for (const e of list) e.marks = 0;
  // ボスのまわりの球：ラッシュの終わりと同時に、すべてが一斉にボスへ
  for (const f of orbs) { f.go = 1; f.sp = 300; }
  if (orbs.length) { tone('sine', 500, 2200, 0.22, 0.1); noise(0.15, 0.12, 3000, 2); }
  const n = tg.length, gap = Math.min(MARK.gapMax, MARK.gapAll / Math.max(1, n));
  ohPop(p.x, p.y - 40, 'RELEASE', '#bfe9ff', 1.3, tr('{0} 連撃', n + orbs.length), true);
  H.fx.push({ k: 'kring', x: p.x, y: p.y, r: MARK.ring + 26, t: 0.5, life: 0.5 });
  tone('sine', 700, 1400, 0.3, 0.1);
  tg.forEach((e, i) => {
    const a = -Math.PI / 2 + i * Math.PI * 2 / n;   // 上から時計回り
    H.fx.push({ k: 'hbul', tgt: e, a, wait: MARK.wait + i * gap, i, n, x: p.x, y: p.y, z: 20, sp: 0, bx: 0, by: 0, age: 0, tr: [], t: 4, life: 4 });
  });
}
function updateBullets(rdt) {
  const p = H.pl;
  updateOrbs(rdt);
  for (const f of H.fx) {
    if (f.k !== 'hbul' || f.t <= 0) continue;
    if (f.wait > 0) {   // 放たれる前：レオのまわりの円に並び、ゆっくり回る
      f.wait -= rdt;
      f.x = p.x + Math.cos(f.a) * MARK.ring; f.y = p.y + Math.sin(f.a) * MARK.ring;
      if (f.wait <= 0) { f.sp = MARK.speed0; f.bx = Math.cos(f.a); f.by = Math.sin(f.a); tone('sine', 1300 + f.i * (900 / Math.max(1, f.n)), 1500 + f.i * (900 / Math.max(1, f.n)), 0.06, 0.05); }
      continue;
    }
    f.age += rdt;
    if (!f.tgt || f.tgt.hp <= 0) f.tgt = nearestFoe(f.x, f.y, 700);   // 狙いが先に倒れたら、近くの敵へ
    if (!f.tgt) { f.t = Math.min(f.t, 0.25); f.x += f.bx * f.sp * rdt; f.y += f.by * f.sp * rdt; continue; }
    const want = Math.atan2(f.tgt.y - f.y, f.tgt.x - f.x), cur = Math.atan2(f.by, f.bx);
    const turn = (MARK.turn0 + f.age * MARK.turn1) * rdt, d = angDiff(cur, want), na = cur + clamp(d, -turn, turn);
    f.bx = Math.cos(na); f.by = Math.sin(na); f.sp = Math.min(MARK.speed1, f.sp + MARK.accel * rdt);
    f.x += f.bx * f.sp * rdt; f.y += f.by * f.sp * rdt;
    f.tr.push({ x: f.x, y: f.y }); if (f.tr.length > 9) f.tr.shift();
    if (Math.hypot(f.tgt.x - f.x, f.tgt.y - f.y) < f.tgt.r + 8 || f.age > 1.2) {
      const e = f.tgt; f.t = 0;
      H.fx.push({ k: 'kflash', x: e.x, y: e.y, z: 30, r: 30, t: 0.14, life: 0.14 });
      for (let j = 0; j < 3; j++) H.fx.push({ k: 'dust', x: e.x, y: e.y, z: 26, vx: f.bx * 160 + rr(-90, 90), vy: f.by * 160 + rr(-90, 90), vz: rr(40, 140), g: 300, rot: 0, vr: 0, t: 0.35, life: 0.35 });
      hurtFoe(e, rushTapDmg(e), Math.atan2(f.by, f.bx), 'laser', true);
      tone('triangle', 2200, 1500, 0.08, 0.05); H.shake = Math.max(H.shake, 2.5);
    }
  }
}
// ボスのまわりの球：置かれた順に等間隔へ並びなおし、ゆっくり回る。放たれると全部が同時にボスの中心へ
function updateOrbs(rdt) {
  const all = H.fx.filter(f => f.k === 'orb' && f.t > 0);
  for (const f of all) {
    const b = f.tgt; f.age += rdt; f.born = Math.min(1, f.born + rdt * 5);
    if (!b || b.hp <= 0) { f.t = Math.min(f.t, 0.2); f.go = 0; continue; }
    if (!f.go) {
      const mine = all.filter(o => o.tgt === b && !o.go), n = mine.length, k = mine.indexOf(f);
      const want = -Math.PI / 2 + k * Math.PI * 2 / n + H.t * 0.6;
      f.ang += angDiff(f.ang, want) * Math.min(1, rdt * 10);
      const R = b.r + MARK.orbR;
      f.x = b.x + Math.cos(f.ang) * R; f.y = b.y + Math.sin(f.ang) * R; f.z = 40 + Math.sin(H.t * 3 + f.i) * 4;
      continue;
    }
    f.sp = Math.min(MARK.orbSpeed, f.sp + 7000 * rdt);
    const a = Math.atan2(b.y - f.y, b.x - f.x), d = Math.hypot(b.x - f.x, b.y - f.y);
    const st = Math.min(d, f.sp * rdt); f.x += Math.cos(a) * st; f.y += Math.sin(a) * st; f.z = lerp(f.z, 50, Math.min(1, rdt * 10));
    f.tr.push({ x: f.x, y: f.y, z: f.z }); if (f.tr.length > 7) f.tr.shift();
    if (d < 10) {
      f.t = 0;
      H.fx.push({ k: 'kflash', x: b.x, y: b.y, z: 50, r: 60, t: 0.18, life: 0.18 });
      hurtFoe(b, MARK.perMark * GEAR.laserK * GEAR.tapK * RUSH.bossLaser, a, 'laser', true);
      if (!H.orbBoom || H.t - H.orbBoom > 0.05) {   // 同時に当たる球の音と揺れは、1回にまとめる
        H.orbBoom = H.t; H.shake = Math.max(H.shake, 9); buzz(30);
        tone('sine', 160, 40, 0.5, 0.25); noise(0.35, 0.25, 900, 1); tone('triangle', 2600, 900, 0.2, 0.08);
        H.fx.push({ k: 'kring', x: b.x, y: b.y, r: b.r + 70, t: 0.6, life: 0.6 });
      }
    }
  }
}
function drawOrb(c, f, a) {
  const q = P3(f.x, f.y, f.z), s = q.s, r = (5 + (f.go ? 1.5 : 0)) * s * (0.4 + f.born * 0.6);
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (let i = 1; i < f.tr.length; i++) {
    const A = P3(f.tr[i - 1].x, f.tr[i - 1].y, f.tr[i - 1].z), B = P3(f.tr[i].x, f.tr[i].y, f.tr[i].z), k = i / f.tr.length;
    c.globalAlpha = k * 0.9 * a; c.strokeStyle = 'rgba(190,230,255,1)'; c.lineWidth = 5 * k * B.s; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
  }
  const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, r * 3.4); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(0.3, 'rgba(200,235,255,.45)'); g.addColorStop(1, 'rgba(170,215,255,0)');
  c.globalAlpha = a; c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, r * 3.4, 0, 7); c.fill();
  c.restore();
  if (!f.go) strokeSilver(c, 0.8, 0.7 * a, () => { c.beginPath(); c.arc(q.x, q.y, r * 1.9, 0, 7); });   // 細い銀の輪
  c.globalAlpha = a; c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x, q.y, r * 0.75, 0, 7); c.fill(); c.globalAlpha = 1;
}
// ブレード：ボスには、各方向から斬りつける。タップのたびにボスのまわりを跳び、反対側へ抜ける細い斬線が残る
function bossSlash(p, b) {
  const W = WEAPON.blade;
  if (!H.rushHome) H.rushHome = { x: p.x, y: p.y };
  H.slashA = (H.slashA == null ? angTo(b, p) : H.slashA) + 2.4;   // 黄金角ずつ回るので、毎回ちがう方向から
  const a = H.slashA, R = b.r + 30, ox = p.x, oy = p.y;
  p.x = b.x + Math.cos(a) * R; p.y = b.y + Math.sin(a) * R; inArena(p, OP.r);
  for (let i = 0; i < 3; i++) H.fx.push({ k: 'ghost', x: lerp(ox, p.x, i / 3), y: lerp(oy, p.y, i / 3), t: 0.2, life: 0.2 });
  const f = angTo(p, b); p.face = f; p.lastAtk = H.t;
  const sa = f + (H.rushHits % 2 ? 0.5 : -0.5);
  p.swing = 0.12; p.swingFace = sa; p.swingAt = H.t; p.swingT = MOT.blade.rush; p.swingMo = 'l'; p.swingDir = H.rushHits % 2 ? 1 : -1; SFX.slash(H.rushHits % 3);
  H.fx.push({ k: 'slash', x: p.x, y: p.y, a: sa, t: 0.12, life: 0.12 });
  // ボスを貫く斬線：少し斜めに、ボスの反対側まで
  const L = b.r + 60, ca = f + (H.rushHits % 2 ? 0.25 : -0.25);
  H.fx.push({ k: 'bcut', x1: b.x - Math.cos(ca) * L, y1: b.y - Math.sin(ca) * L, x2: b.x + Math.cos(ca) * L, y2: b.y + Math.sin(ca) * L, x: b.x, y: b.y, t: 0.35, life: 0.35 });
  hurtFoe(b, W.dmg * GEAR.bladeK * RUSH.bossTap * GEAR.tapK * RUSH.bossBlade, f, 'blade', true);
  H.shake = Math.max(H.shake, 3);
}
function drawBossCut(c, f, a) {
  const A = P3(f.x1, f.y1, 40), B = P3(f.x2, f.y2, 40), k = f.t / f.life, g = Math.min(1, (1 - k) * 8);   // 一瞬で伸び、ゆっくり消える
  const Bx = lerp(A.x, B.x, g), By = lerp(A.y, B.y, g);
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  c.globalAlpha = k * 0.5; c.strokeStyle = 'rgba(200,230,255,1)'; c.lineWidth = 7 * k; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(Bx, By); c.stroke(); c.restore();
  strokeSilver(c, 1.6 * k + 0.4, k, () => { c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(Bx, By); });
  c.globalAlpha = 1;
}
function drawBullet(c, f) {
  if (f.wait > 0) {   // 並んで待つ弾：小さなひし形。放たれる直前に明るくなる
    const q = P3(f.x, f.y, f.z), r = 3.2 * q.s, al = Math.min(1, 0.45 + (0.18 - Math.min(0.18, f.wait)) * 3);
    strokeSilver(c, 1, al, () => { c.beginPath(); c.moveTo(q.x, q.y - r); c.lineTo(q.x + r, q.y); c.lineTo(q.x, q.y + r); c.lineTo(q.x - r, q.y); c.closePath(); });
    c.globalAlpha = 1; return;
  }
  const q = P3(f.x, f.y, f.z);
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (let i = 1; i < f.tr.length; i++) {   // 光の尾
    const A = P3(f.tr[i - 1].x, f.tr[i - 1].y, f.z), B = P3(f.tr[i].x, f.tr[i].y, f.z), k = i / f.tr.length;
    c.globalAlpha = k * 0.8; c.strokeStyle = 'rgba(190,230,255,1)'; c.lineWidth = 3 * k * B.s; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
  }
  const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, 9 * q.s); g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(190,230,255,0)');
  c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, 9 * q.s, 0, 7); c.fill();
  c.restore();
  c.fillStyle = FXC.steel + '.5)'; c.beginPath(); c.arc(q.x, q.y, 2.6 * q.s, 0, 7); c.fill();
  c.fillStyle = '#fff'; c.beginPath(); c.arc(q.x, q.y, 1.8 * q.s, 0, 7); c.fill();
}
// 照準の印：敵の上に、細いひし形が重なっていく（重ねるほど濃く、多く）
function drawMarks(c) {
  for (const e of H.enemies) {
    const n = e.marks || 0; if (!n || e.hp <= 0 || e.kind === 'boss') continue;   // ボスは球で示す
    e.markT = Math.max(0, (e.markT || 0) - 1 / 60);
    const q = P3(e.x, e.y, e.kind === 'boss' ? 60 : 34), s = q.s, pop = 1 + (e.markT || 0) * 1.2;
    const dia = r => () => { c.beginPath(); c.moveTo(q.x, q.y - r); c.lineTo(q.x + r, q.y); c.lineTo(q.x, q.y + r); c.lineTo(q.x - r, q.y); c.closePath(); };
    c.save(); c.globalCompositeOperation = 'lighter';   // 印のまわりの、ほのかな光
    const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, (18 + Math.min(n, 4) * 6) * s);
    g.addColorStop(0, `rgba(210,235,255,${0.25 + Math.min(n, 6) * 0.06})`); g.addColorStop(1, 'rgba(180,220,255,0)');
    c.fillStyle = g; c.beginPath(); c.arc(q.x, q.y, (18 + Math.min(n, 4) * 6) * s, 0, 7); c.fill(); c.restore();
    for (let i = 0; i < Math.min(n, 4); i++) strokeSilver(c, i ? 1 : 1.5, 1 - i * 0.15, dia((11 + i * 6) * s * pop));
    // 十字の細い線（照準）と、まん中の点
    strokeSilver(c, 0.7, 0.8, () => { const a = 6 * s, b = (14 + Math.min(n, 4) * 5) * s; c.beginPath(); c.moveTo(q.x - b, q.y); c.lineTo(q.x - a, q.y); c.moveTo(q.x + a, q.y); c.lineTo(q.x + b, q.y); c.moveTo(q.x, q.y - b); c.lineTo(q.x, q.y - a); c.moveTo(q.x, q.y + a); c.lineTo(q.x, q.y + b); });
    c.globalAlpha = 1; c.fillStyle = '#fff'; c.fillRect(q.x - 1, q.y - 1, 2, 2);
    if (n > 1) { c.font = `300 ${Math.round(12 * Math.max(0.9, s))}px ${FONT_UI}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.shadowColor = 'rgba(8,10,16,.9)'; c.shadowBlur = 4; c.fillStyle = '#ecebe8'; c.fillText('×' + n, q.x + (16 + Math.min(n, 4) * 5) * s, q.y - 8 * s); c.shadowBlur = 0; }
  }
  c.globalAlpha = 1;
}
// 光線：レオから印の敵へ、細く鋭い光（mline は刻んだときの一瞬の線）
function drawBeam(c, f, a) {
  const p = H.pl, A = P3(p.x, p.y, 17), B = P3(f.x, f.y, 30);
  const k = f.k === 'beam' ? Math.pow(a, 0.6) : a;
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  if (f.k === 'beam') {
    c.globalAlpha = k * 0.5; c.strokeStyle = 'rgba(170,220,255,1)'; c.lineWidth = 6 * f.w; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
    const g = c.createRadialGradient(B.x, B.y, 0, B.x, B.y, 22 * B.s); g.addColorStop(0, `rgba(255,255,255,${k})`); g.addColorStop(1, 'rgba(200,230,255,0)');
    c.globalAlpha = 1; c.fillStyle = g; c.beginPath(); c.arc(B.x, B.y, 22 * B.s, 0, 7); c.fill();
  }
  c.restore();
  c.globalAlpha = k; c.strokeStyle = FXC.steel + '.4)'; c.lineWidth = f.k === 'beam' ? 3 : 2; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
  c.strokeStyle = '#ffffff'; c.lineWidth = f.k === 'beam' ? 1.4 : 0.7; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
  c.globalAlpha = 1;
}

// ---------- 敵の攻撃の予兆：静かで無機質な、計器の線 ----------
// 赤く塗りつぶさない。くすんだ紅の細い線が、時間とともに描かれていく。向きが固まる（lock）と線が閉じ、目盛りが刻まれる
// 重なり対策：いちばん先に当たる攻撃（focus）だけを詳しく描き、ほかは輪郭だけを薄く描く
const TELE = { col: 'rgba(150,40,56,', soft: 'rgba(150,40,56,.05)', lockFill: 'rgba(150,40,56,.12)', quiet: 0.45 };
function teleLine(c, w, al, draw) {   // 下に白い光を薄く敷いて、上にくすんだ紅の細い線（白い床でも、暗い床でも読める）
  c.globalAlpha = al; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = w + 1.6; draw(); c.stroke();
  c.strokeStyle = TELE.col + '1)'; c.lineWidth = w; draw(); c.stroke(); c.globalAlpha = 1;
}
function teleDia(c, x, y, r, al, fill) {
  c.globalAlpha = al; c.strokeStyle = TELE.col + '1)'; c.fillStyle = TELE.col + '1)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(x, y - r); c.lineTo(x + r, y); c.lineTo(x, y + r); c.lineTo(x - r, y); c.closePath(); fill ? c.fill() : c.stroke(); c.globalAlpha = 1;
}
// 地面の扇：弧が中央から描かれていき、lk で閉じて目盛りが刻まれる（ドロイド・ボスの薙ぎ払い）
function teleFan(c, x, y, face, R, arc, k, lk, focus) {
  const a0 = face - arc, a1 = face + arc, q = focus ? 1 : TELE.quiet;
  c.globalAlpha = q; c.fillStyle = lk ? TELE.lockFill : TELE.soft; pathCircle(c, x, y, 0, R, a0, a1, true); c.fill(); c.globalAlpha = 1;
  const h = lk ? arc : arc * (0.15 + k * 0.85);
  teleLine(c, lk ? 1.3 : 0.9, (lk ? 0.95 : 0.35 + k * 0.4) * q, () => pathCircle(c, x, y, 0, R, face - h, face + h));
  if (!lk || !focus) return;
  teleLine(c, 0.7, 0.6, () => pathCircle(c, x, y, 0, R * 0.62, a0, a1));
  teleLine(c, 0.9, 0.85, () => { c.beginPath(); for (const a of [a0, a1]) { const o = P3(x, y, 0), e = P3(x + Math.cos(a) * R, y + Math.sin(a) * R, 0); c.moveTo(o.x, o.y); c.lineTo(e.x, e.y); } });
  teleLine(c, 0.7, 0.8, () => { c.beginPath(); for (let i = 1; i < 8; i++) { const a = a0 + (a1 - a0) * i / 8, q1 = P3(x + Math.cos(a) * R, y + Math.sin(a) * R, 0), q2 = P3(x + Math.cos(a) * (R - 6), y + Math.sin(a) * (R - 6), 0); c.moveTo(q1.x, q1.y); c.lineTo(q2.x, q2.y); } });
}
function drawTeleDroid(c, e, p, focus = true) {
  const A = DROID_ATK[e.atk || 'h'], k = clamp(1 - e.t / (e.wt || A.windup), 0, 1), lk = !!e.lock;
  if (e.atk === 'v') teleStrip(c, e.x, e.y, e.face, A.reach + 6, A.w, k, lk, focus);   // 縦斬り：前へ細長い帯
  else teleFan(c, e.x, e.y, e.face, A.reach + 10, A.arc, k, lk, focus);              // 横薙ぎ：近くを広い扇
  const q = P3(e.x, e.y, 84);
  teleDia(c, q.x, q.y, 4 * q.s, (0.5 + k * 0.5) * (focus ? 1 : 0.6), lk);
}
// 地面の帯：両脇の線が前へ伸びていき、lk で先が閉じて横の目盛りが刻まれる（ドロイドの縦斬り）
function teleStrip(c, x, y, face, L, W, k, lk, focus) {
  const fx = Math.cos(face), fy = Math.sin(face), w = W / 2, q = focus ? 1 : TELE.quiet, l = lk ? L : L * (0.2 + k * 0.8);
  const P = (f, sd) => [x + fx * f - fy * w * sd, y + fy * f + fx * w * sd, 0];
  c.globalAlpha = q; c.fillStyle = lk ? TELE.lockFill : TELE.soft;
  const pts = [P(0, -1), P(L, -1), P(L, 1), P(0, 1)].map(a => P3(...a));
  c.beginPath(); pts.forEach((o, i) => i ? c.lineTo(o.x, o.y) : c.moveTo(o.x, o.y)); c.closePath(); c.fill(); c.globalAlpha = 1;
  for (const sd of [-1, 1]) teleLine(c, lk ? 1.3 : 0.9, (lk ? 0.95 : 0.35 + k * 0.4) * q, () => line3path(c, P(0, sd), P(l, sd)));
  if (!lk || !focus) return;
  teleLine(c, 1, 0.9, () => line3path(c, P(L, -1), P(L, 1)));
  teleLine(c, 0.7, 0.75, () => { c.beginPath(); for (let f = 18; f < L; f += 18) { const a = P3(...P(f, -1)), b = P3(...P(f, 1)); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); } });
}
// 狙いの線：先へ行くほど消えていく。lk で目盛り。横の2本は短く薄く
function teleRay(c, x, y, z, a, L, al, lk, ticks) {
  const A = P3(x, y, z), B = P3(x + Math.cos(a) * L, y + Math.sin(a) * L, z);
  const g = c.createLinearGradient(A.x, A.y, B.x, B.y);
  g.addColorStop(0, TELE.col + '1)'); g.addColorStop(0.6, TELE.col + '.8)'); g.addColorStop(1, TELE.col + '0)');
  const gw = c.createLinearGradient(A.x, A.y, B.x, B.y);
  gw.addColorStop(0, 'rgba(255,255,255,.55)'); gw.addColorStop(1, 'rgba(255,255,255,0)');
  c.globalAlpha = al; c.lineWidth = (lk ? 1.1 : 0.7) + 1.6; c.strokeStyle = gw; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
  c.lineWidth = lk ? 1.1 : 0.7; c.strokeStyle = g; c.stroke();
  if (ticks) teleLine(c, 0.7, al * 0.8, () => { c.beginPath(); for (let s = 60; s < L * 0.7; s += 60) { const px = x + Math.cos(a) * s, py = y + Math.sin(a) * s, nx = -Math.sin(a) * 4, ny = Math.cos(a) * 4, q1 = P3(px + nx, py + ny, z), q2 = P3(px - nx, py - ny, z); c.moveTo(q1.x, q1.y); c.lineTo(q2.x, q2.y); } });
  c.globalAlpha = 1;
}
function drawTeleDrone(c, e, focus = true) {
  const D = FOE.drone, k = clamp(1 - e.t / (e.wt || D.charge), 0, 1), lk = e.t <= D.lock * teleK(), z = 32, q = focus ? 1 : TELE.quiet;
  const L = (lk ? 360 : 80 + k * 280);
  teleRay(c, e.x, e.y, z, e.face, L, (lk ? 0.95 : 0.3 + k * 0.4) * q, lk, lk && focus);
  for (const d of [-1, 1]) teleRay(c, e.x, e.y, z, e.face + d * D.spread, L * 0.6, (lk ? 0.6 : 0.2 + k * 0.25) * q, lk, false);
  const h = P3(e.x, e.y, 52); teleDia(c, h.x, h.y, 3.5 * h.s, (0.5 + k * 0.5) * q, lk);
}

// ---------- ボスの予兆（同じ静かな計器の線） ----------
function drawTeleBoss(c, e) {
  const K = bossK(e), B = BOSS;
  if (e.st === 'sweep') {   // 薙ぎ払い：大きな扇。最後の3割で閉じて目盛り
    const k = clamp(1 - e.t / (B.sweep.windup * K), 0, 1);
    teleFan(c, e.x, e.y, e.face, B.sweep.reach + 10, B.sweep.arc, k, k > 0.7, true);
  }
  if (e.st === 'aim' || e.st === 'dash') {   // 突進：通り道の両脇に細い線が伸びていく。直前に横の目盛りが刻まれる
    const k = e.st === 'aim' ? clamp(1 - e.t / (B.dash.aim * K), 0, 1) : 1, L = B.dash.speed * B.dash.time * (0.25 + 0.75 * k);
    const fx = Math.cos(e.face), fy = Math.sin(e.face), w = e.r + 6, lk = k > 0.7;
    c.globalAlpha = lk ? 1 : 0.6; c.fillStyle = TELE.soft;
    const pts = [[e.x - fy * w, e.y + fx * w], [e.x + fx * L - fy * w, e.y + fy * L + fx * w], [e.x + fx * L + fy * w, e.y + fy * L - fx * w], [e.x + fy * w, e.y - fx * w]].map(([a, b]) => P3(a, b, 0));
    c.beginPath(); pts.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.closePath(); c.fill(); c.globalAlpha = 1;
    for (const sd of [-1, 1]) teleLine(c, lk ? 1.2 : 0.8, lk ? 0.95 : 0.35 + k * 0.4, () => line3path(c, [e.x - fy * w * sd, e.y + fx * w * sd, 0], [e.x + fx * L - fy * w * sd, e.y + fy * L + fx * w * sd, 0]));
    if (lk) teleLine(c, 0.7, 0.75, () => { c.beginPath(); for (let s = 50; s < L; s += 50) { const q1 = P3(e.x + fx * s - fy * w, e.y + fy * s + fx * w, 0), q2 = P3(e.x + fx * s + fy * w, e.y + fy * s - fx * w, 0); c.moveTo(q1.x, q1.y); c.lineTo(q2.x, q2.y); } });
    const end = P3(e.x + fx * L, e.y + fy * L, 0); teleDia(c, end.x, end.y, 4 * end.s, lk ? 0.9 : 0.5, lk);
  }
  if (e.st === 'ring') {   // 全方位の弾：短い放射の線と、先の小さなひし形
    for (let i = 0; i < B.ring.n; i++) {
      const a = i * Math.PI * 2 / B.ring.n + (e.waves % 2 ? Math.PI / B.ring.n : 0);
      teleLine(c, 0.8, 0.6, () => line3path(c, [e.x + Math.cos(a) * 44, e.y + Math.sin(a) * 44, 0], [e.x + Math.cos(a) * 104, e.y + Math.sin(a) * 104, 0]));
      const q = P3(e.x + Math.cos(a) * 110, e.y + Math.sin(a) * 110, 0); teleDia(c, q.x, q.y, 2.5 * q.s, 0.7, true);
    }
  }
  for (const s of e.stomps) {   // 踏みつけ：細い円の中で、内側の円がひろがっていく。直前に周りへ目盛り
    if (s.done) continue;
    const k = clamp(1 - Math.max(0, s.t) / s.life, 0, 1), R = B.stomp.r;
    c.fillStyle = TELE.soft; pathCircle(c, s.x, s.y, 0, R); c.fill();
    teleLine(c, 1, 0.5 + k * 0.45, () => pathCircle(c, s.x, s.y, 0, R));
    teleLine(c, 0.7, 0.35 + k * 0.4, () => pathCircle(c, s.x, s.y, 0, Math.max(2, R * k)));
    if (k > 0.7) teleLine(c, 0.7, 0.8, () => { c.beginPath(); for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, q1 = P3(s.x + Math.cos(a) * R, s.y + Math.sin(a) * R, 0), q2 = P3(s.x + Math.cos(a) * (R + 6), s.y + Math.sin(a) * (R + 6), 0); c.moveTo(q1.x, q1.y); c.lineTo(q2.x, q2.y); } });
    const q = P3(s.x, s.y, 0); teleDia(c, q.x, q.y, 3 * q.s, 0.5 + k * 0.5, k > 0.7);
  }
}
// 攻撃のあとの隙（open）：足もとに、切れ目のある細い白銀の輪
function drawOpen(c) {
  for (const e of H.enemies) {
    if (!(e.open > 0) || e.kind === 'boss' || e.hp <= 0) continue;
    const al = Math.min(1, e.open / 0.3), R = e.r + 9;
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + H.t * 0.6; strokeSilver(c, 0.9, 0.8 * al, () => pathCircle(c, e.x, e.y, 1, R, a + 0.2, a + Math.PI / 2 - 0.2)); }
  }
  c.globalAlpha = 1;
}
function line3path(c, a, b) { const A = P3(...a), B = P3(...b); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); }

// ---------- 敵の弾：予兆と同じ、静かな計器の意匠 ----------
// 赤く光るカプセルをやめ、くすんだ紅の細いひし形（針）にする。うしろへ、先ほど消えていく細い線。まわりに当たり判定の淡い輪
function drawFoeShot(c, s) {
  const z = 30, sp = Math.hypot(s.vx, s.vy) || 1, ux = s.vx / sp, uy = s.vy / sp, L = Math.min(70, sp * 0.22);
  const A = P3(s.x - ux * L, s.y - uy * L, z), B = P3(s.x, s.y, z), q = B, r = s.r;
  // 影（床の上の細い線）
  c.strokeStyle = 'rgba(20,26,40,.12)'; c.lineWidth = 1.5; line3path(c, [s.x - ux * L * 0.6, s.y - uy * L * 0.6, 0], [s.x, s.y, 0]); c.stroke();
  // 尾：先ほど濃く、うしろへ消える細い線
  const g = c.createLinearGradient(A.x, A.y, B.x, B.y); g.addColorStop(0, TELE.col + '0)'); g.addColorStop(1, TELE.col + '.9)');
  const gw = c.createLinearGradient(A.x, A.y, B.x, B.y); gw.addColorStop(0, 'rgba(255,255,255,0)'); gw.addColorStop(1, 'rgba(255,255,255,.6)');
  c.lineCap = 'round'; c.lineWidth = 3; c.strokeStyle = gw; c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); c.stroke();
  c.lineWidth = 1.2; c.strokeStyle = g; c.stroke();
  // 当たり判定の淡い輪
  c.globalAlpha = 0.5; c.strokeStyle = TELE.col + '1)'; c.lineWidth = 0.8; c.beginPath(); c.ellipse(q.x, q.y, r * q.s, r * q.s * CAM.sin, 0, 0, 7); c.stroke(); c.globalAlpha = 1;
  // 本体：進む向きに長い、細いひし形（針）
  const a = Math.atan2(B.y - A.y, B.x - A.x), l = r * 1.7 * q.s, w = r * 0.55 * q.s;
  c.save(); c.translate(q.x, q.y); c.rotate(a);
  c.beginPath(); c.moveTo(l, 0); c.lineTo(0, w); c.lineTo(-l * 0.8, 0); c.lineTo(0, -w); c.closePath();
  c.fillStyle = 'rgba(255,255,255,.7)'; c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.stroke();
  c.fillStyle = TELE.col + '.95)'; c.fill();
  c.fillStyle = '#fff'; c.fillRect(-1, -1, 2, 2);
  c.restore();
}

// ---------- レオの体力：足もとの輪のすぐ下に、細い線で ----------
// 白銀の細い線。減ったぶんは白く残ってから、ゆっくり縮む。少なくなると、くすんだ紅になって静かに脈打つ
function drawLeoHp(c) {
  const p = H.pl; if (p.dead) return;
  const k = Math.max(0, p.hp / p.maxhp);
  p.hpShow = p.hpShow == null ? k : (p.hpShow > k ? Math.max(k, p.hpShow - 0.5 / 60) : k);
  const q = P3(p.x, p.y + 27, 0), w = 46, x = Math.round(q.x - w / 2), y = Math.round(q.y + 3), low = k < 0.35;
  c.fillStyle = 'rgba(8,10,16,.55)'; c.fillRect(x - 1, y - 1, w + 2, 5);
  c.fillStyle = 'rgba(255,255,255,.85)'; c.fillRect(x, y, w * p.hpShow, 3);   // 減った直後のぶん
  const pulse = low ? 0.65 + 0.35 * Math.sin(H.t * 6) : 1;
  c.globalAlpha = pulse; c.fillStyle = low ? '#c23a4e' : '#dfe7ee'; c.fillRect(x, y, w * k, 3); c.globalAlpha = 1;
  c.fillStyle = 'rgba(8,10,16,.7)'; for (let i = 1; i < 4; i++) c.fillRect(x + Math.round(w * i / 4), y, 1, 3);   // 4分の1ごとの目盛り
  // 左に、いまの武器の紋章（画面下の切り替えパネルのかわり）。切り替えた直後は少し大きく光る
  const sw = p.swapT > 0 ? p.swapT / 0.5 : 0, sc = 0.3 * (1 + sw * 0.4), P = EDEN_EMB[p.weapon === 'blade' ? 'blade' : 'laser'];
  c.save(); c.translate(x - 9 - 24 * sc, y + 1.5 - 24 * sc); c.scale(sc, sc); c.lineJoin = 'round';
  c.strokeStyle = 'rgba(8,10,16,.8)'; c.lineWidth = 4 / sc; c.stroke(P);
  c.strokeStyle = p.weapon === 'blade' ? '#bff6ff' : '#ffe9a0'; c.lineWidth = 1.6 / sc; c.stroke(P); c.restore();
}

// =====================================================================
// エデンの解析：三つの紋章のレーダーと、解析のエフェクト
// =====================================================================
// 紋章（48×48 の線）：ブレード＝細い刃と鍔、レーザー＝天体の輪と四方の光、回避＝片翼の羽根
const EDEN_EMB = {
  blade: new Path2D('M24 6L26.4 30H21.6Z M24 10V27 M16 31Q24 28 32 31 M24 31V39.5 M24 40a2 2 0 1 0 0.01 0 M32 31q4 0 5.4-3.6'),
  laser: new Path2D('M24 15a9 9 0 1 1 0 18a9 9 0 1 1 0-18 M24 5V12 M24 36V43 M5 24H12 M36 24H43 M24 20.6L27.4 24L24 27.4L20.6 24Z'),
  evade: new Path2D('M13 39Q17 18 37 8Q33 27 13 39Z M13 39L31 15 M19 31.5L27 28 M17 35.5L23 33.5 M22 26L32 21'),
};
const RADAR = { w: 168, h: 118, cx: 84, cy: 66, R: 38, er: 53, emb: 0.44, ori: { blade: -Math.PI / 2, laser: Math.PI / 6, evade: Math.PI * 5 / 6 } };
const EW = { wave: null, noise: 0, scanAt: 0, dot: null, trail: [], glyph: 0 };
const _ohNewE = ohNew;
ohNew = function () { _ohNewE(); EW.wave = null; EW.noise = 0; EW.scanAt = 3; EW.dot = null; EW.trail = []; };

// 解析が切りかわったとき（OEDEN.set から呼ぶ）
function edenFx(s) {
  if (OH_TYPES[s]) {
    // ② 解析完了の波：画面が一瞬色を失い、紅い輪がレオへ縮み、そこから外へ広がる波が敵の目を順に灯す
    // （解析完了の波は、なくした。解析が決まったことは、レーダーの紋章が紅く灯ることで示す）
  } else if (s === 'unread') {
    EW.noise = 0.8;   // ⑤ 解析不能のノイズ
    for (const e of H.enemies) e.flick = 0.7;
    noise(0.25, 0.08, 4000, 1); tone('square', 300, 280, 0.12, 0.03); tone('square', 610, 590, 0.1, 0.02, 0.08);
  }
}
function updateEdenFx(rdt) {
  const W = EW.wave;
  if (W) {
    W.t += rdt;
    const p = H.pl, r = Math.max(0, (W.t - 0.35) * 950);
    if (W.t > 0.35) for (const e of H.enemies) if (!W.hit.has(e) && Math.hypot(e.x - p.x, e.y - p.y) < r) { W.hit.add(e); e.eyeF = FOE.eyeFlash * 0.8; }
    if (W.t > 1.4) EW.wave = null;
  }
  EW.noise = Math.max(0, EW.noise - rdt);
  for (const e of H.enemies) if (e.flick > 0) { e.flick -= rdt; if (Math.random() < 0.25) e.eyeF = FOE.eyeFlash * Math.random() * 0.5; }
  // ④ 解析中のスキャン：数秒おきに、細い光の線がレオの上を通り抜ける
  if (H.t > EW.scanAt + 0.7) EW.scanAt = H.t + (OEDEN.state === 'scan' ? 3.5 : 6) + Math.random() * 2;
}
const _ohUpdE = ohUpdate;
ohUpdate = function (dt) { _ohUpdE(dt); if (H && !H.over) updateEdenFx(dt * rushK()); };

// ① 対策の向き：対策が効く敵の正面に、紋章と弧を描く（障壁＝ひし形、受け流し＝交差の線）。そこを避けて回りこめばよい
function edenGuard(e) {
  if (H.rush > 0 || e.open > 0 || e.spawnT > 0 || e.hp <= 0) return null;
  if (e.kind === 'boss') { if (e.st === 'stun') return null; return OEDEN.is('blade') ? 'parry' : OEDEN.is('laser') ? 'barrier' : null; }
  if (OEDEN.is('blade') && e.kind === 'droid' && e.st !== 'strike') return 'parry';
  if (OEDEN.is('laser') && (e.kind === 'droid' || e.kind === 'drone')) return 'barrier';
  return null;
}
function drawEdenGround(c) {
  const p = H.pl;
  for (const e of H.enemies) {   // ① 正面の弧（床）
    const g = edenGuard(e); if (!g) continue;
    const hot = (e.guardT || 0) > 0, A = 1.2, R = e.r + 10;
    c.globalAlpha = hot ? 1 : 0.75; c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 5; pathCircle(c, e.x, e.y, 0, R, e.face - A, e.face + A); c.stroke();
    c.strokeStyle = TELE.col + '1)'; c.lineWidth = hot ? 3.4 : 2.6; pathCircle(c, e.x, e.y, 0, R, e.face - A, e.face + A); c.stroke(); c.globalAlpha = 1;
  }
  const W = EW.wave;   // ② 解析完了：縮む輪 → 広がる波
  if (W) {
    if (W.t < 0.35) { const k = W.t / 0.35, r = 260 * (1 - k * k) + 4; teleLine(c, 1.4, 0.4 + k * 0.6, () => pathCircle(c, p.x, p.y, 0, r)); }
    else { const u = W.t - 0.35, r = u * 950, a = Math.max(0, 1 - u / 1.05); teleLine(c, 1.2, a * 0.8, () => pathCircle(c, p.x, p.y, 0, r)); teleLine(c, 0.7, a * 0.35, () => pathCircle(c, p.x, p.y, 0, Math.max(0, r - 26))); }
  }
}
function drawEdenAir(c) {
  for (const e of H.enemies) {   // ① 正面の紋章（宙）
    const g = edenGuard(e); if (!g) continue;
    e.guardT = Math.max(0, (e.guardT || 0) - 1 / 60);
    const hot = e.guardT > 0, d = e.r + (e.kind === 'boss' ? 18 : 14);
    const q = P3(e.x + Math.cos(e.face) * d, e.y + Math.sin(e.face) * d, e.kind === 'boss' ? 46 : 24), s = q.s * (hot ? 1.3 : 1) * (e.kind === 'boss' ? 1.4 : 1), r = 9 * s;
    const al = hot ? 1 : 0.92, dia = rr => { c.beginPath(); c.moveTo(q.x, q.y - rr); c.lineTo(q.x + rr, q.y); c.lineTo(q.x, q.y + rr); c.lineTo(q.x - rr, q.y); c.closePath(); };
    // 台座：暗い、塗りのひし形（白い床でも、暗い床でも形が読める）
    c.globalAlpha = al * 0.8; c.fillStyle = 'rgba(14,10,14,.72)'; dia(r * 1.45); c.fill();
    teleLine(c, 1, al * 0.8, () => dia(r * 1.45));
    if (g === 'barrier') {   // 障壁：盾のような、二重のひし形
      c.globalAlpha = al * (hot ? 0.6 : 0.35); c.fillStyle = TELE.col + '1)'; dia(r * 0.8); c.fill(); c.globalAlpha = 1;
      teleLine(c, 2.2, al, () => dia(r * 0.8));
      teleLine(c, 1.6, al, () => { c.beginPath(); c.moveTo(q.x - r * 0.38, q.y); c.lineTo(q.x + r * 0.38, q.y); });
    } else {   // 受け流し：太い交差の線
      teleLine(c, 2.4, al, () => { c.beginPath(); c.moveTo(q.x - r * 0.62, q.y - r * 0.62); c.lineTo(q.x + r * 0.62, q.y + r * 0.62); c.moveTo(q.x + r * 0.62, q.y - r * 0.62); c.lineTo(q.x - r * 0.62, q.y + r * 0.62); });
    }
    c.globalAlpha = 1;
  }
  // ④ スキャン：細い光の線が、レオの頭から足もとへ通り抜ける
  const u = (H.t - EW.scanAt) / 0.7;
  if (u > 0 && u < 1 && !H.pl.dead) {
    const p = H.pl, top = P3(p.x, p.y, 52), bot = P3(p.x, p.y, 0), y = lerp(top.y, bot.y, u), w = 34 * bot.s;
    const g = c.createLinearGradient(bot.x - w, 0, bot.x + w, 0);
    g.addColorStop(0, 'rgba(190,60,76,0)'); g.addColorStop(0.5, `rgba(255,190,200,${0.75 * Math.sin(u * Math.PI)})`); g.addColorStop(1, 'rgba(190,60,76,0)');
    c.fillStyle = g; c.fillRect(bot.x - w, y - 0.6, w * 2, 1.2);
    c.fillStyle = `rgba(150,40,56,${0.25 * Math.sin(u * Math.PI)})`; c.fillRect(bot.x - w * 0.7, y - 5, w * 1.4, 0.6);
  }
}

// ---------- 三つの紋章のレーダー（画面右上） ----------
// 三角形の頂点に、ブレード・レーザー・回避の紋章。中の光の点が、エデンの読む型へゆっくり寄っていく。
// 解析が決まると、その紋章が紅く灯る。③ 書き換えの予兆：ほかの型へ移りそうなとき、その頂点へ細いゲージが伸びる
const GLYPHS = '▯▮◇◆╳╱╲┼░▒';
function drawEdenRadar() {
  const cv = document.getElementById('edenCv'); if (!cv) return;
  const dpr = Math.min(2, window.devicePixelRatio || 1), Wd = RADAR.w, Hd = RADAR.h;
  if (cv.width !== Wd * dpr) { cv.width = Wd * dpr; cv.height = Hd * dpr; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, Wd, Hd);
  { const bg = c.createRadialGradient(RADAR.cx, RADAR.cy, 0, RADAR.cx, RADAR.cy, 58); bg.addColorStop(0, 'rgba(8,10,16,.5)'); bg.addColorStop(0.6, 'rgba(8,10,16,.3)'); bg.addColorStop(1, 'rgba(8,10,16,0)'); c.fillStyle = bg; c.fillRect(0, 0, Wd, Hd); }   // 白い床でも読めるよう、ほの暗く
  const nz = EW.noise > 0, jx = nz ? (Math.random() - 0.5) * 4 * EW.noise : 0;
  const cx = RADAR.cx + jx, cy = RADAR.cy, R = RADAR.R, V = k => ({ x: cx + Math.cos(RADAR.ori[k]) * R, y: cy + Math.sin(RADAR.ori[k]) * R });
  const { tot } = OEDEN.shares(), st = OEDEN.state, locked = !!OH_TYPES[st];
  // 三角形：白銀の細い二重線。頂点の近くで少し切れる（ボタンの枠と同じ）
  const tri = (r, gap) => { c.beginPath(); for (let i = 0; i < 3; i++) { const a = OH_KEYS[i], b = OH_KEYS[(i + 1) % 3]; const A = { x: cx + Math.cos(RADAR.ori[a]) * r, y: cy + Math.sin(RADAR.ori[a]) * r }, B = { x: cx + Math.cos(RADAR.ori[b]) * r, y: cy + Math.sin(RADAR.ori[b]) * r }; const L = Math.hypot(B.x - A.x, B.y - A.y), g = gap / L; c.moveTo(lerp(A.x, B.x, g), lerp(A.y, B.y, g)); c.lineTo(lerp(A.x, B.x, 1 - g), lerp(A.y, B.y, 1 - g)); } };
  c.lineCap = 'round';
  c.strokeStyle = 'rgba(8,10,16,.6)'; c.lineWidth = 3; tri(R, 6); c.stroke();
  c.strokeStyle = 'rgba(225,232,240,.85)'; c.lineWidth = 1; tri(R, 6); c.stroke();
  c.strokeStyle = 'rgba(225,232,240,.28)'; c.lineWidth = 0.7; tri(R - 4, 8); c.stroke(); tri(R * 0.5, 4); c.stroke();
  c.strokeStyle = 'rgba(225,232,240,.15)'; c.beginPath(); for (const k of OH_KEYS) { const v = V(k); c.moveTo(cx, cy); c.lineTo(v.x, v.y); } c.stroke();
  // ③ 書き換えの予兆
  const cand = OEDEN.cand, rew = cand !== st && OH_TYPES[cand] && tot >= OH_P.min;
  const prog = rew ? Math.min(1, Math.min(OEDEN.candT / OH_P.hold, (H.t - OEDEN.changedAt) / OH_P.gap)) : 0;
  // 光の点：割合の重心へ、ゆっくり寄る。通った跡が薄く残る
  let tx = cx, ty = cy;
  if (tot > 0.5) { tx = 0; ty = 0; for (const k of OH_KEYS) { const v = V(k), r = OEDEN.sc[k] / tot; tx += v.x * r; ty += v.y * r; } }
  if (!EW.dot) EW.dot = { x: tx, y: ty };
  EW.dot.x = lerp(EW.dot.x, tx, 0.06); EW.dot.y = lerp(EW.dot.y, ty, 0.06);
  if (nz) { EW.dot.x += (Math.random() - 0.5) * 6; EW.dot.y += (Math.random() - 0.5) * 6; }
  EW.trail.push({ x: EW.dot.x, y: EW.dot.y }); if (EW.trail.length > 24) EW.trail.shift();
  c.strokeStyle = 'rgba(255,190,200,.35)'; c.lineWidth = 0.8; c.beginPath(); EW.trail.forEach((q, i) => i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y)); c.stroke();
  const dc = locked ? '#ff8a96' : st === 'unread' ? '#c9b6ff' : '#f2f5f8';
  const g = c.createRadialGradient(EW.dot.x, EW.dot.y, 0, EW.dot.x, EW.dot.y, 9); g.addColorStop(0, dc); g.addColorStop(1, 'rgba(255,255,255,0)');
  c.globalAlpha = 0.6; c.fillStyle = g; c.beginPath(); c.arc(EW.dot.x, EW.dot.y, 9, 0, 7); c.fill(); c.globalAlpha = 1;
  c.fillStyle = '#fff'; c.save(); c.translate(EW.dot.x, EW.dot.y); c.rotate(Math.PI / 4); c.fillRect(-2, -2, 4, 4); c.restore();
  // 頂点の紋章
  for (const k of OH_KEYS) {
    const a = RADAR.ori[k], x = cx + Math.cos(a) * RADAR.er, y = cy + Math.sin(a) * RADAR.er + (k === 'blade' ? 4 : -2), on = st === k, cd = rew && cand === k;
    const blink = cd ? 0.55 + 0.45 * Math.sin(H.t * 10) : 1, sc = RADAR.emb;
    if (on) { const gg = c.createRadialGradient(x, y, 0, x, y, 15); gg.addColorStop(0, `rgba(194,58,78,${0.35 + 0.25 * OEDEN.flashT})`); gg.addColorStop(1, 'rgba(194,58,78,0)'); c.fillStyle = gg; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); }
    c.save(); c.translate(x - 24 * sc, y - 24 * sc); c.scale(sc, sc); c.lineJoin = 'round';
    c.strokeStyle = 'rgba(8,10,16,.7)'; c.lineWidth = 3.6 / sc; c.stroke(EDEN_EMB[k]);
    c.globalAlpha = blink; c.strokeStyle = on ? '#e0566a' : cd ? '#ff9aa5' : 'rgba(225,232,240,' + (0.45 + (tot > 0.5 ? OEDEN.sc[k] / tot : 0) * 0.55) + ')'; c.lineWidth = 1.4 / sc; c.stroke(EDEN_EMB[k]);
    c.restore(); c.globalAlpha = 1;
    if (on) { c.strokeStyle = 'rgba(224,86,106,.8)'; c.lineWidth = 0.8; c.beginPath(); c.arc(x, y, 12 + OEDEN.flashT * 8, 0, 7); c.stroke(); }
  }
  // 文字：状態と、敵の対策
  const scr = t => nz ? t.replace(/[^ ]/g, ch => Math.random() < EW.noise ? GLYPHS[Math.random() * GLYPHS.length | 0] : ch) : t;
  const T = OH_TYPES[st], head = document.getElementById('edenHead'), sub = document.getElementById('edenSub');
  if (head) {
    head.textContent = scr(rew ? 'REWRITING' : T ? ({ blade: 'BLADE', laser: 'LASER', evade: 'EVADE' })[st] : st === 'unread' ? 'UNREADABLE' : 'SCANNING');
    head.className = rew ? 'rw' : T ? 'lk' : st === 'unread' ? 'ur' : '';
    sub.textContent = scr(rew ? tr('→ {0}', tr(OH_TYPES[cand].name)) : T ? tr(T.foe) : st === 'unread' ? tr('解析不能') : tr('解析中…'));
  }
  document.getElementById('eden').classList.toggle('flash', OEDEN.flashT > 0);
  document.getElementById('eden').classList.toggle('noise', nz);
}
