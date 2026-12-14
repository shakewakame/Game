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
const MARK = { perMark: 22, max: 8, gap: 0.035 };   // perMark：印1つのダメージ（装備の倍率がかかる）。gap：一斉射撃の間隔（秒）
function laserMark(p) {
  // 印の少ない敵から順に刻む（散らしてから重ねる）。同じなら近い敵
  const list = H.enemies.filter(e => e.spawnT <= 0 && e.hp > 0 && Math.hypot(e.x - p.x, e.y - p.y) - e.r < RUSH.laserReach && (e.marks || 0) < MARK.max);
  if (!list.length) { ohPop(p.x, p.y - 30, 'NO TARGET', '#9aa6bd', 0.5); H.tapCd = 0.25; return; }
  list.sort((a, b) => (a.marks || 0) - (b.marks || 0) || Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  const t = list[0];
  t.marks = (t.marks || 0) + 1; t.markT = 0.25; H.rushHits++;
  p.face = angTo(p, t); p.lastAtk = H.t;
  H.fx.push({ k: 'mline', x: t.x, y: t.y, t: 0.22, life: 0.22 });   // レオから印へ、細い線が一瞬
  tone('sine', 2400 + Math.min(t.marks, 8) * 140, 2400 + Math.min(t.marks, 8) * 140, 0.04, 0.05); noise(0.02, 0.12, 7000, 4);
}
function laserRelease(p, list) {
  const W = WEAPON.laser, n = list.reduce((a, e) => a + e.marks, 0);
  ohPop(p.x, p.y - 40, 'RELEASE', '#bfe9ff', 1.3, tr('{0} 連撃', n), true);
  tone('sine', 900, 1800, 0.25, 0.12); noise(0.3, 0.25, 5200, 1.2);
  list.sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y));
  list.forEach((e, i) => FX_LATER.push({ t: i * MARK.gap, fn: () => {
    if (e.hp <= 0) return;
    H.fx.push({ k: 'beam', x: e.x, y: e.y, t: 0.42, life: 0.42, w: Math.min(1, 0.4 + e.marks * 0.12) });
    const m = e.marks; e.marks = 0;
    hurtFoe(e, MARK.perMark * m * GEAR.laserK * GEAR.tapK, angTo(p, e), 'laser');
    tone('triangle', 1600 + i * 60, 1200, 0.12, 0.05);
  } }));
  H.shake = Math.max(H.shake, 3 + Math.min(6, n * 0.3));
}
// 照準の印：敵の上に、細いひし形が重なっていく（重ねるほど濃く、多く）
function drawMarks(c) {
  for (const e of H.enemies) {
    const n = e.marks || 0; if (!n || e.hp <= 0) continue;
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
const TELE = { col: 'rgba(150,40,56,', soft: 'rgba(150,40,56,.06)', lockFill: 'rgba(150,40,56,.13)' };
function teleLine(c, w, al, draw) {   // 下に白い光を薄く敷いて、上にくすんだ紅の細い線（白い床でも、暗い床でも読める）
  c.globalAlpha = al; c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = w + 1.6; draw(); c.stroke();
  c.strokeStyle = TELE.col + '1)'; c.lineWidth = w; draw(); c.stroke(); c.globalAlpha = 1;
}
function drawTeleDroid(c, e, p) {
  const D = FOE.droid, tgt = e.lock || p, k = clamp(1 - e.t / (D.windup + (e.feint ? D.feintT : 0)), 0, 1);
  const step = clamp(Math.hypot(tgt.x - e.x, tgt.y - e.y) - D.reach * 0.7, 0, D.lunge);
  const ax = e.x + Math.cos(e.face) * step, ay = e.y + Math.sin(e.face) * step, R = D.reach + 10, a0 = e.face - D.arc, a1 = e.face + D.arc;
  const lk = !!e.lock;
  // 面：ごく薄く。固まると、すこしだけ濃く
  c.fillStyle = lk ? TELE.lockFill : TELE.soft; pathCircle(c, ax, ay, 0, R, a0, a1, true); c.fill();
  // 外の弧：まん中から左右へ、時間とともに描かれていく。固まると閉じる
  const h = lk ? D.arc : D.arc * (0.15 + k * 0.85);
  teleLine(c, lk ? 1.3 : 0.9, lk ? 0.95 : 0.35 + k * 0.4, () => pathCircle(c, ax, ay, 0, R, e.face - h, e.face + h));
  if (lk) {
    teleLine(c, 0.7, 0.6, () => pathCircle(c, ax, ay, 0, R * 0.62, a0, a1));   // 内側の弧
    // 両脇の線と、外の弧の目盛り（計器のように）
    teleLine(c, 0.9, 0.85, () => { c.beginPath(); for (const a of [a0, a1]) { const o = P3(ax, ay, 0), q = P3(ax + Math.cos(a) * R, ay + Math.sin(a) * R, 0); c.moveTo(o.x, o.y); c.lineTo(q.x, q.y); } });
    teleLine(c, 0.7, 0.8, () => { c.beginPath(); for (let i = 1; i < 8; i++) { const a = a0 + (a1 - a0) * i / 8, q1 = P3(ax + Math.cos(a) * R, ay + Math.sin(a) * R, 0), q2 = P3(ax + Math.cos(a) * (R - 6), ay + Math.sin(a) * (R - 6), 0); c.moveTo(q1.x, q1.y); c.lineTo(q2.x, q2.y); } });
  }
  if (step > 8) teleLine(c, 0.7, lk ? 0.7 : 0.3, () => line3path(c, [e.x, e.y, 0], [ax, ay, 0]));
  // 頭の上：小さなひし形の輪郭。固まると中が埋まる
  const q = P3(e.x, e.y, 84), r = 4 * q.s;
  c.globalAlpha = 0.5 + k * 0.5; c.strokeStyle = TELE.col + '1)'; c.lineWidth = 1;
  c.beginPath(); c.moveTo(q.x, q.y - r); c.lineTo(q.x + r, q.y); c.lineTo(q.x, q.y + r); c.lineTo(q.x - r, q.y); c.closePath(); c.stroke();
  if (lk) { c.fillStyle = TELE.col + '1)'; c.fill(); }
  c.globalAlpha = 1;
}
function drawTeleDrone(c, e) {
  const D = FOE.drone, k = clamp(1 - e.t / D.charge, 0, 1), lk = e.t <= D.lock, z = 32, L = 420 * (lk ? 1 : 0.2 + k * 0.8);
  for (const d of [-1, 0, 1]) {
    const a = e.face + d * D.spread, ex = e.x + Math.cos(a) * L, ey = e.y + Math.sin(a) * L;
    // 狙いの線：ドローンから静かに伸びていく。固まると先まで届き、等間隔に小さな目盛りが刻まれる
    teleLine(c, lk ? 1.1 : 0.7, lk ? 0.9 : 0.25 + k * 0.4, () => line3path(c, [e.x, e.y, z], [ex, ey, z]));
    if (lk) teleLine(c, 0.7, 0.7, () => { c.beginPath(); for (let s = 60; s < L; s += 60) { const x = e.x + Math.cos(a) * s, y = e.y + Math.sin(a) * s, nx = -Math.sin(a) * 4, ny = Math.cos(a) * 4, q1 = P3(x + nx, y + ny, z), q2 = P3(x - nx, y - ny, z); c.moveTo(q1.x, q1.y); c.lineTo(q2.x, q2.y); } });
    // 線の先の小さなひし形
    const q = P3(ex, ey, z), r = 3 * q.s;
    c.globalAlpha = lk ? 0.9 : 0.4; c.fillStyle = TELE.col + '1)';
    c.beginPath(); c.moveTo(q.x, q.y - r); c.lineTo(q.x + r, q.y); c.lineTo(q.x, q.y + r); c.lineTo(q.x - r, q.y); c.closePath(); c.fill(); c.globalAlpha = 1;
  }
}
function line3path(c, a, b) { const A = P3(...a), B = P3(...b); c.beginPath(); c.moveTo(A.x, A.y); c.lineTo(B.x, B.y); }
