// 縦画面・片手操作：ドラッグ移動・ダブルタップ切り替え・フリック回避を、1本の指の動きから見分ける
// 設計書 5「操作（縦画面・片手）」。判定の数値は設定画面で変えられ、端末に保存される
'use strict';

const GCFG_DEFAULT = {
  tapMove: 12,      // タップとみなす、指の動きの最大（px）
  tapTime: 0.22,    // タップとみなす、押している時間の最大（秒）
  dblGap: 0.15,     // 1回目のタップを離してから、2回目を押すまでの最大（秒）
  flickDist: 28,    // フリックとみなす、動きの最小（px）
  flickTime: 0.22,  // フリックとみなす、押している時間の最大（秒）
  flickSpeed: 1.0,  // フリックとみなす、速さの最小（px / ミリ秒）
  midFlick: 1,      // 移動中に指を離さず素早くはらっても回避する（1 = する）
  midSpeed: 1.0,    // 移動中フリックの速さの最小（px / ミリ秒、直近0.06秒で測る）
  midDist: 36,      // 移動中フリックの動きの最小（直近0.06秒で、px）
  stickR: 56,       // スティックの半径（px）。これだけ離すと全速
  showLog: 0,       // 判定の結果を画面に出す（ふだんは出さない。⚙ で表示にできる）
  cam: 55,          // 斜め上から見下ろす角度（度）。90 に近いほど真上
  zoom: 1.3,        // 斜めの表示の寄り（大きいほどキャラが大きく、見える範囲は狭い）
  flat: 0,          // 1 = 前の真上からの表示
  foeMax: 6,        // 同時に出る敵の最大の数（本番の想定は 20 くらい）
  foeGap: 3.0,      // 敵が出てくる間隔（秒）。時間がたつと最後は4割まで短くなる
  v: 4,             // 設定の版。初期値を変えたら上げる
};
const GCFG_KEY = 'promise.onehand.cfg';
const GCFG = { ...GCFG_DEFAULT };
try {
  const saved = JSON.parse(localStorage.getItem(GCFG_KEY) || '{}');
  // 版が古い保存は、変えた初期値（フリックの速さ・ダブルタップの間隔・敵の量）だけ新しくする
  if ((saved.v || 1) < 2) { delete saved.flickSpeed; delete saved.dblGap; saved.v = 2; }
  if (saved.v < 3) { delete saved.foes; saved.v = 3; }   // 敵の量を「最大の数」と「間隔」に分けた
  if (saved.v < 4) { delete saved.showLog; saved.v = 4; }   // 判定の記録は、ふだん出さないようにした
  Object.assign(GCFG, saved);
} catch (e) { }
function saveGcfg() { try { localStorage.setItem(GCFG_KEY, JSON.stringify(GCFG)); } catch (e) { } }

// ゲームが読む値。dodge と swap は、読んだら消す
const GES = {
  mx: 0, my: 0,          // 移動（-1〜1）
  dodge: null,           // { dx, dy }：回避の向き
  swap: false,           // 武器の切り替え
  taps: 0,               // ラッシュ中のタップの回数（読んだら消す）
  rush: false,           // ラッシュ中か（ゲームが書く）
  touch: null,           // 今の指：{ ox, oy, cx, cy }（画面の座標、スティックの描画用）
  log: [],               // 判定の記録 { text, t }
  count: { tap: 0, dbl: 0, flick: 0, mid: 0, drag: 0 },
};
const gesNow = () => performance.now() / 1000;
function gesLog(text) { GES.log.unshift({ text, t: gesNow() }); GES.log.length = Math.min(GES.log.length, 5); }

function bindGestures(el) {
  let f = null;              // 今の指
  let lastTap = null;        // 1回目のタップ { x, y, t }
  const pos = e => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  el.addEventListener('pointerdown', e => {
    // ラッシュ中：押した瞬間に攻撃（離すのを待たない）。2本目の指の連打も数える
    if (GES.rush) { e.preventDefault(); GES.taps++; GES.count.tap++; gesLog(tr('タップ（ラッシュ攻撃）')); if (f) return; }
    else if (f) return;      // 2本目の指は使わない
    e.preventDefault();
    try { el.setPointerCapture(e.pointerId); } catch (_) { }
    const p = pos(e), t = gesNow();
    f = { rushTap: GES.rush, id: e.pointerId, x0: p.x, y0: p.y, t0: t, ox: p.x, oy: p.y, cx: p.x, cy: p.y, max: 0, samples: [{ x: p.x, y: p.y, t }], midAt: -9, dragged: false };
    GES.touch = f;
  });
  el.addEventListener('pointermove', e => {
    if (!f || e.pointerId !== f.id) return;
    e.preventDefault();
    const p = pos(e), t = gesNow();
    f.cx = p.x; f.cy = p.y;
    f.max = Math.max(f.max, Math.hypot(p.x - f.x0, p.y - f.y0));
    f.samples.push({ x: p.x, y: p.y, t });
    while (f.samples.length > 2 && t - f.samples[0].t > 0.06) f.samples.shift();
    // 移動中フリック：押してから少したったあとの、急なはらい
    if (GCFG.midFlick && t - f.t0 > GCFG.flickTime && t - f.midAt > 0.3) {
      const s = f.samples[0], dt = (t - s.t) * 1000, dx = p.x - s.x, dy = p.y - s.y, d = Math.hypot(dx, dy);
      if (dt > 0 && d >= GCFG.midDist && d / dt >= GCFG.midSpeed) {
        GES.dodge = { dx: dx / d, dy: dy / d };
        f.midAt = t; GES.count.mid++;
        f.ox = p.x; f.oy = p.y;   // スティックの中心を今の指に置き直す（はらった勢いで走り続けない）
        gesLog(tr('フリック（移動中） {0}px/ms', (d / dt).toFixed(1)));
        return;
      }
    }
    // スティック：中心から離れすぎたら、中心を指についてこさせる
    const dx = f.cx - f.ox, dy = f.cy - f.oy, d = Math.hypot(dx, dy);
    if (d > GCFG.stickR) { f.ox = f.cx - dx / d * GCFG.stickR; f.oy = f.cy - dy / d * GCFG.stickR; }
    if (!f.dragged && f.max >= GCFG.tapMove && t - f.t0 > GCFG.flickTime) { f.dragged = true; GES.count.drag++; }
    updateStick();
  });
  const end = e => {
    if (!f || e.pointerId !== f.id) return;
    const p = pos(e), t = gesNow(), dt = t - f.t0;
    const dx = p.x - f.x0, dy = p.y - f.y0, d = Math.hypot(dx, dy);
    if (e.type === 'pointerup') {
      if (dt <= GCFG.flickTime && d >= GCFG.flickDist && d / (dt * 1000) >= GCFG.flickSpeed && t - f.midAt > 0.3) {
        GES.dodge = { dx: dx / d, dy: dy / d }; GES.count.flick++;
        gesLog(tr('フリック {0}px {1}秒', Math.round(d), dt.toFixed(2)));
        lastTap = null;
      } else if (dt <= GCFG.tapTime && f.max < GCFG.tapMove) {
        if (f.rushTap || GES.rush) {
          // ラッシュ中：攻撃は押した瞬間に数えた。武器の切り替えはしない（押す前にラッシュが始まっていたら、ここで数える）
          if (!f.rushTap) { GES.taps++; GES.count.tap++; }
          lastTap = null;
        } else if (lastTap && f.t0 - lastTap.t <= GCFG.dblGap && Math.hypot(p.x - lastTap.x, p.y - lastTap.y) < 80) {
          GES.swap = true; GES.count.dbl++; lastTap = null;
          gesLog(tr('ダブルタップ'));
        } else {
          lastTap = { x: p.x, y: p.y, t }; GES.count.tap++;
          gesLog(tr('タップ（もう1回で切り替え）'));
        }
      } else if (f.dragged) {
        lastTap = null;
      } else {
        lastTap = null;
        gesLog(tr('判定なし（{0}px {1}秒）', Math.round(f.max), dt.toFixed(2)));
      }
    }
    f = null; GES.touch = null; GES.mx = GES.my = 0;
  };
  el.addEventListener('pointerup', end);
  el.addEventListener('pointercancel', end);

  function updateStick() {
    if (!f) { GES.mx = GES.my = 0; return; }
    const dx = f.cx - f.ox, dy = f.cy - f.oy, d = Math.hypot(dx, dy);
    if (d < 6) { GES.mx = GES.my = 0; return; }
    const k = Math.min(1, d / GCFG.stickR);
    GES.mx = dx / d * k; GES.my = dy / d * k;
  }
}

// キーボード（PCでのテスト用）：WASD・矢印で移動、Space で回避、Q / E で切り替え
const ohKeys = {};
addEventListener('keydown', e => {
  if (e.repeat) return;
  ohKeys[e.code] = true;
  if (e.code === 'Space') { e.preventDefault(); GES.dodge = 'move'; }
  if (e.code === 'KeyQ' || e.code === 'KeyE') GES.swap = true;
  if (e.code === 'KeyJ' || e.code === 'Enter') GES.taps++;   // ラッシュ中の攻撃（PC用）
});
addEventListener('keyup', e => { ohKeys[e.code] = false; });
function keyMove() {
  const x = (ohKeys.KeyD || ohKeys.ArrowRight ? 1 : 0) - (ohKeys.KeyA || ohKeys.ArrowLeft ? 1 : 0);
  const y = (ohKeys.KeyS || ohKeys.ArrowDown ? 1 : 0) - (ohKeys.KeyW || ohKeys.ArrowUp ? 1 : 0);
  const m = Math.hypot(x, y);
  return m ? { x: x / m, y: y / m } : null;
}

Object.assign(EN, {
  'フリック（移動中） {0}px/ms': 'Flick (while moving) {0}px/ms', 'フリック {0}px {1}秒': 'Flick {0}px {1}s',
  'ダブルタップ': 'Double tap', 'タップ（ラッシュ攻撃）': 'Tap (rush strike)', 'タップ（もう1回で切り替え）': 'Tap (once more to switch)',
  '判定なし（{0}px {1}秒）': 'No gesture ({0}px {1}s)',
});
