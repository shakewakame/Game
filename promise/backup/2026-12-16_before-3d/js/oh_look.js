// 見た目の仕上げ（案A）：今の Canvas 2D のまま、3D らしい空気を足す
//  ① 濡れた床：ところどころの水たまりと、キャラの映りこみ（上下反転して、ぼかして、下へ消える）
//  ② 足もとの陰：キャラのまわりの床だけを、やわらかく暗く（影の計算はしない）
//  ③ 縁の光：立っているもの全体の、光の側の輪郭に白銀の細い光（リムライト）
//  ④ 遠くの霧：奥（画面の上）ほど、白い霧に溶ける
// oh_draw3.js の ohDraw3 から呼ぶ。LOOK.on を false にすると、すべて前の見た目に戻る
'use strict';
const LOOK = {
  on: true,
  refl: 0.26, reflBlur: 2.2, reflLen: 70,        // 映りこみの濃さ・ぼかし・下へ消えるまでの長さ（画面の px）
  pud: 0.42,                                      // 水たまりの上の映りこみの濃さ（水たまりの外には映らない）
  ao: 0.5,                                       // 足もとの陰の濃さ
  outline: false,                                 // 輪郭の光と影（いまは使わない）
  rim: 0.8, rimW: 1.6, rimCol: '#ffffff',         // 縁の光の濃さ・太さ（画面の px）・色
  edge: 0.38, edgeCol: '#28324a',                 // 影の側（左下）の細い暗い縁：白い床の上でも形が浮く
  fog: 0.7, fogCol: [226, 231, 240],             // 遠くの霧（いちばん奥の濃さ）・色
};
const LK = { ent: null, rim: null, refl: null };
// 比べるとき：アドレスの最後に ?look=0 をつけると、前の見た目で遊べる
try { if (new URLSearchParams(location.search).get('look') === '0') LOOK.on = false; } catch (e) { }
function lkCanvas(k, scale = 1) {
  const W = Math.ceil(OW * ODPR * scale), Hh = Math.ceil(OH * ODPR * scale);
  let cv = LK[k];
  if (!cv) cv = LK[k] = document.createElement('canvas');
  if (cv.width !== W || cv.height !== Hh) { cv.width = W; cv.height = Hh; }
  if (!cv.noGlow) {   // 映りこみ・縁の光の下書きでは、ぼかしの光（shadowBlur）を描かない（重いので）
    const x = cv.getContext('2d');
    Object.defineProperty(x, 'shadowBlur', { set() { }, get() { return 0; } });
    Object.defineProperty(x, 'filter', { set() { }, get() { return 'none'; } });
    cv.noGlow = true;
  }
  return cv;
}
// 水たまり：アリーナに固定した、ゆがんだ楕円（毎回同じ場所）
const PUDDLES = (() => {
  const R = makeRng(4242), out = [];
  for (let i = 0; i < 400 && out.length < 26; i++) { const d = { x: R() * ARENA.w, y: R() * ARENA.h, rx: 24 + R() * 40, ry: 0, k: 0.55 + R() * 0.3, a: R() * Math.PI, w: R() * 6 }; d.ry = d.rx * d.k; if (out.every(o => Math.hypot(o.x - d.x, o.y - d.y) > 230)) out.push(d); }   // 重ならないよう、間をあける
  return out;
})();
function puddlePath(c, d, grow = 0) { c.beginPath(); puddleSub(c, d, grow); }
function puddleSub(c, d, grow = 0) {
  const n = 30;
  for (let i = 0; i <= n; i++) {
    const t = i / n * Math.PI * 2, wob = 1 + 0.07 * Math.sin(t * 2 + d.w) + 0.04 * Math.sin(t * 3 + d.w * 2);
    const lx = Math.cos(t) * (d.rx + grow) * wob, ly = Math.sin(t) * (d.ry + grow) * wob;
    const q = P3(d.x + lx * Math.cos(d.a) - ly * Math.sin(d.a), d.y + lx * Math.sin(d.a) + ly * Math.cos(d.a), 0);
    i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y);
  }
  c.closePath();
}
const lkVisible = (d, xA, xB, yA, yB) => d.x + d.rx > xA && d.x - d.rx < xB && d.y + d.rx > yA && d.y - d.rx < yB;

// ① 床：水たまり（少し暗く、空の色を映す）
function lookFloor(c, xA, xB, yA, yB) {
  if (!LOOK.on || LOOK.noPud) return;
  for (const d of PUDDLES) {
    if (!lkVisible(d, xA, xB, yA, yB)) continue;
    c.fillStyle = 'rgba(96,110,140,.08)'; puddlePath(c, d); c.fill();
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 0.8; puddlePath(c, d); c.stroke();
  }
}
// ① 映りこみ：立っているもの（refl つき）を、足もとの線で上下反転して描く。半分の解像度で描いて、ぼかして重ねる
function lookReflect(c, ents, xA, xB, yA, yB) {
  lookPerf();
  if (!LOOK.on || LOOK.noRefl || LK.low > 1) return;
  const k = 0.33, cv = lkCanvas('refl', k), r = cv.getContext('2d');
  r.setTransform(1, 0, 0, 1, 0, 0); r.clearRect(0, 0, cv.width, cv.height);
  const T = c.getTransform(), near = PUDDLES.filter(d => lkVisible(d, xA, xB, yA, yB));
  if (!near.length) return;
  for (const n of ents) {
    if (!n.foot) continue;
    if (!near.some(d => Math.hypot(d.x - n.foot[0], d.y - n.foot[1]) < d.rx + 140)) continue;   // 近くに水たまりがなければ描かない
    const fy = P3(n.foot[0], n.foot[1], 0).y;
    r.setTransform(T.a * k, 0, 0, -T.d * k, T.e * k, (T.d * 2 * fy + T.f) * k);   // y → 2*fy - y
    r.globalCompositeOperation = 'source-over'; n.d(r);
    // 足もとから下へ、だんだん消える
    r.setTransform(T.a * k, 0, 0, T.d * k, T.e * k, T.f * k);
    const g = r.createLinearGradient(0, fy, 0, fy + LOOK.reflLen);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,1)');
    const qx = P3(n.foot[0], n.foot[1], 0).x, hw = (n.r || 16) * 5;
    r.globalCompositeOperation = 'destination-out'; r.fillStyle = g; r.fillRect(qx - hw, fy, hw * 2, LOOK.reflLen + 260);
  }
  r.globalCompositeOperation = 'source-over';
  // 映りこみは水たまりの上だけ（全部の水たまりを1つの形にして、1回で重ねる）。
  // ぼかしは filter を使わず、低い解像度で描いたものを引きのばして作る（軽い）
  c.save(); c.beginPath();
  for (const d of PUDDLES) if (lkVisible(d, xA, xB, yA, yB)) puddleSub(c, d);
  c.clip(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = LOOK.pud; c.drawImage(cv, 0, 0, cv.width / k, cv.height / k);
  c.restore();
}
// ② 足もとの陰：キャラのまわりの床を、やわらかく暗く
function lookAO(c, ents) {
  if (!LOOK.on) return;
  for (const n of ents) {
    if (!n.foot) continue;
    const q = P3(n.foot[0], n.foot[1], 0), R = (n.r || 16) * 2.4 * q.s;
    const g = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, R);
    g.addColorStop(0, `rgba(30,36,52,${LOOK.ao})`); g.addColorStop(0.45, `rgba(30,36,52,${LOOK.ao * 0.45})`); g.addColorStop(1, 'rgba(30,36,52,0)');
    c.fillStyle = g; c.save(); c.translate(q.x, q.y); c.scale(1, 0.55); c.translate(-q.x, -q.y); c.beginPath(); c.arc(q.x, q.y, R, 0, 7); c.fill(); c.restore();
  }
}
// ③ 縁の光：立っているものを、ふつうに描いたあと、半分の解像度で形だけ描きなおし、
//    「形」から「左下へずらした形」を削って、右上の縁だけを白銀にして重ねる
function lookEnts(c, ents) {
  for (const n of ents) n.d(c);
  if (!LOOK.on || !LOOK.outline || LK.low >= 1) return;
  const k = 0.5, rv = lkCanvas('rim', k), r = rv.getContext('2d'), w = LOOK.rimW * ODPR * k;
  const sv = lkCanvas('ent', k), e = sv.getContext('2d'), T = c.getTransform();
  e.setTransform(1, 0, 0, 1, 0, 0); e.clearRect(0, 0, sv.width, sv.height);
  e.setTransform(T.a * k, 0, 0, T.d * k, T.e * k, T.f * k);
  for (const n of ents) n.d(e);
  const edge = (col, dx, dy, al) => {
    r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = 'copy'; r.drawImage(sv, 0, 0);
    r.globalCompositeOperation = 'source-in'; r.fillStyle = col; r.fillRect(0, 0, rv.width, rv.height);
    r.globalCompositeOperation = 'destination-out'; r.drawImage(sv, dx, dy);
    r.globalCompositeOperation = 'source-over';
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = al; c.drawImage(rv, 0, 0, rv.width / k, rv.height / k); c.restore();
  };
  edge(LOOK.edgeCol, w * 0.8, -w * 0.8, LOOK.edge);   // 左下の縁を暗く
  edge(LOOK.rimCol, -w, w, LOOK.rim);                // 右上の縁を白銀に
}
// 重いときは自動で軽くする：2秒の平均が 22ms を超えたら、まず縁の光、つぎに映りこみを止める（LK.low）
LK.low = 0; LK.acc = 0; LK.n = 0; LK.last = 0;
function lookPerf() {
  const now = performance.now(), dt = LK.last ? now - LK.last : 16; LK.last = now;
  if (dt > 200) return;   // タブの切り替えなどは数えない
  LK.acc += dt; LK.n++;
  if (LK.acc > 2000) { const avg = LK.acc / LK.n; if (avg > 22 && LK.low < 2) LK.low++; LK.acc = 0; LK.n = 0; }
}
// ④ 遠くの霧：画面の上（奥）ほど白く。レオのあたりでは消える
function lookFog(c) {
  if (!LOOK.on) return;
  const [R, G, B] = LOOK.fogCol, y1 = OH * CAM_SCREEN_Y * 0.62;
  const g = c.createLinearGradient(0, 0, 0, y1);
  g.addColorStop(0, `rgba(${R},${G},${B},${LOOK.fog})`); g.addColorStop(0.45, `rgba(${R},${G},${B},${LOOK.fog * 0.45})`); g.addColorStop(1, `rgba(${R},${G},${B},0)`);
  c.save(); c.setTransform(ODPR, 0, 0, ODPR, 0, 0); c.fillStyle = g; c.fillRect(0, 0, OW, y1); c.restore();
}
