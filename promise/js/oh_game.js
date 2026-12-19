// 縦画面・片手操作の試作：自動攻撃の2つの武器、フリック回避、群れで来る敵、エデンの解析（3つの型）
'use strict';

// ---------- 調整用の数値（ここをいじれば手ごたえが変わる） ----------
const OP = { speed: 176, hp: 100, r: 12, time: 180 };
const WEAPON = {
  blade: { name: 'ブレード', range: 80, arc: 1.15, every: 0.42, dmg: 16, push: 14 },
  laser: { name: 'レーザー銃', range: 330, every: 0.13, dmg: 3, speed: 950 },
};
const DODGE = { time: 0.17, speed: 720, inv: 0.24, lag: 0.12, cool: 0.75, just: 0.07, near: 0.2, nearR: 10 };
// ジャスト回避は「当たる直前」だけ：near 0.4→0.15→0.2 秒、just 0.14→0.05→0.07 秒、nearR 16→8→10（0.15 は実機で厳しすぎたので、少しだけゆるめた）
// near：この秒数のうちに当たるはずだった攻撃を、フリックで避けたらジャスト回避。nearR：当たり判定に足す余裕（px）
// パーツ：倒したロボットから落ちる。近づくと吸い寄せられて拾える。集めると整備室で装備を組み立てられる（oh_meta.js）
// value：拾った1つが装備パーツいくつになるか
const PART = { drop: { drone: 1, droid: 1, boss: 25 }, value: 3, magnet: 90, pull: 520, life: 25 };
function dropParts(x, y, n) {
  for (let i = 0; i < n; i++) { const a = rr(0, 6.28), sp = rr(60, 200) * (n > 3 ? 1.8 : 1); H.fx.push({ k: 'part', x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: PART.life, life: PART.life, spin: rr(0, 6) }); }
}
// 装備で変わる値（oh_meta.js の gearApply が、戦いの前に書きこむ）
const GEAR = { hp: 0, bladeK: 1, laserK: 1, rushT: 0, tapK: 1, dodgeK: 1, justHeal: 0, rushCapB: 0, rushCapG: 0 };
// ラッシュ：ぎりぎりで避けると、まわりがほぼ止まり、タップで攻撃を連打できる
const RUSH = {
  time: 4.5,      // 続く時間（実際の秒。旧 3.0：1体に3〜4回かかるので、ゆとりを持たせる）
  slowK: 0.1,     // 敵と弾の速さ（1 = ふつう）
  atkK: 0.4,      // 自動攻撃の間隔（ふつうの何倍か）
  taps: { drone: 3, droid: 4 },   // タップ何回で倒れるか（ブレードの斬撃・レーザーの照準どちらも）。装備の倍率では変わらない
  tapGap: 0.16,
  heavyGap: 1.6,  // コンボの強い段のあとは、次のタップまで少し長く待つ（重い一撃の手ごたえ）   // タップ攻撃の最小の間隔（秒。旧 0.07：1回ずつの手ごたえを感じられるように）
  warp: 420,      // ブレード：この距離までの敵へ、一瞬で踏み込んで斬る（画面に映る敵ならほぼ届く）
  laserReach: 480, // レーザー：この距離までの敵を狙う
  cap: 10,        // ラッシュ1回で攻撃できる回数（N の武器）。武器のレア度で2回ずつ増える（R 12 / SR 14 / SSR 16 / 限定 18）。使い切ると、すぐラッシュが終わる
  capPer: 2,      // 装備の「ラッシュの上限 +1」が、実際に何回ぶんか
  cool: 0,        // ラッシュが終わってから、次のラッシュが出せるまで（秒。0 = なし）。判定を厳しくしたので、クールタイムはなし
  delay: 0.45,    // ラッシュの始め：止まった世界で、タップできるまでの「ため」（実際の秒）。この間はタップも自動攻撃も出ない
  tapBuf: 2,      // 間隔より速く連打した分を、いくつまで覚えておくか
  endT: 0.35,     // 終わる前の戻り（だんだん速さが戻る）
  bossTap: 1.1,   // ボスへのブレードのタップ：ふつうの斬撃の何倍か
  bossBlade: 1.62, bossLaser: 2.28,   // ボスへのラッシュの倍率。上限が 6→10 回に増えた分だけ下げ、ラッシュ1回でボスに与える量は前と同じ
};
// レーザーの構え：射程に敵がいると銃を構え、向きを保ったまま動く
// レオの攻撃の動き（見た目だけ。当たる瞬間は変えない）
// 連続攻撃（コンボ）：武器ごとに「弱・弱・強」の段があり、一撃ごとに次までの間（gap 秒）が違う。手を止めて reset 秒たつか、武器を持ち替えると最初の段へ
// k：ふつうの一撃の何倍か、mo：動き（l 弱 / h 強 / t 突き / s 回転 / w 縦振りの衝撃波）、arc・range：当たる扇の広さと長さ（ふつうの何倍か）、push：押し返し
// 1回り（全段）の平均の強さは、どの武器もふつうの連打の ±10% ほどに揃えてある（強い段のぶん、弱い段を軽くしている）
const COMBO = {
  reset: 0.9,
  blade: {
    b0: [{ k: 0.8, gap: 0.34, mo: 'l' }, { k: 0.9, gap: 0.3, mo: 'l' }, { k: 1.8, gap: 0.72, mo: 'h', arc: 1.3, range: 1.15, push: 34 }],
    b2: [{ k: 0.7, gap: 0.26, mo: 't', arc: 0.4, range: 1.3 }, { k: 0.7, gap: 0.26, mo: 't', arc: 0.4, range: 1.3 }, { k: 1.0, gap: 0.36, mo: 'l' }, { k: 1.5, gap: 0.7, mo: 'h', arc: 1.3, range: 1.15, push: 34 }],
    b3: [{ k: 0.55, gap: 0.16, mo: 'l' }, { k: 0.55, gap: 0.32, mo: 'l' }, { k: 0.55, gap: 0.16, mo: 'l' }, { k: 0.55, gap: 0.32, mo: 'l' }, { k: 1.4, gap: 0.7, mo: 's', arc: 3.2, range: 1.05, push: 26 }],
    b4: [{ k: 0.8, gap: 0.32, mo: 'l' }, { k: 0.9, gap: 0.3, mo: 'l' }, { k: 1.3, gap: 0.5, mo: 'h', arc: 1.3, range: 1.15, push: 30 }, { k: 1.6, gap: 0.74, mo: 'w', arc: 0.35, range: 2.2, push: 20 }],
    x1: [{ k: 0.8, gap: 0.3, mo: 'l' }, { k: 0.8, gap: 0.3, mo: 'l' }, { k: 1.2, gap: 0.55, mo: 's', arc: 3.2, range: 1.05, push: 26 }, { k: 1.6, gap: 0.72, mo: 'w', arc: 0.35, range: 2.2, push: 20 }],
  },
  laser: {},   // 銃は間を空けずに撃ち続ける（段はなし）。かわりに型が違う → GUN
  alias: { b1: 'b0' },   // b1（青光）は支給品と同じ型
};
// レーザー銃の型：通常・高出力・貫通・電撃・チャージ。every 撃つ間隔、k 1発の強さ（ふつうの何倍か）、r 弾の太さ、sp 弾の速さ、push 押し返し
// 1秒あたりの強さは、通常（23）に近く揃え、型の得意な場面（まとまった敵・近づく敵・強い敵）で差が出るようにしている
const GUN = {
  g0: { type: 'normal', every: 0.13, k: 1 },
  g1: { type: 'power', every: 0.21, k: 1.75, r: 5, sp: 1.1, push: 7 },
  g2: { type: 'pierce', every: 0.13, k: 0.85, r: 3.5, sp: 1.25, pierce: 1 },
  g3: { type: 'shock', every: 0.13, k: 0.8, chain: 2, chainR: 120, chainK: 0.6 },
  g4: { type: 'charge', every: 0.13, k: 0.8, full: 1.6, bigK: 4.5, bigR: 9, bigSp: 0.6 },
};
function gunOf() { const id = (typeof SAVE !== 'undefined' && SAVE.eq && SAVE.eq.gun) || 'g0'; return GUN[id] || GUN.g0; }
function comboOf(weapon) {
  const slot = weapon === 'blade' ? 'blade' : 'gun', T = COMBO[weapon === 'blade' ? 'blade' : 'laser'];
  let id = (typeof SAVE !== 'undefined' && SAVE.eq && SAVE.eq[slot]) || (weapon === 'blade' ? 'b0' : 'g0');
  id = COMBO.alias[id] || id;
  return T[id] || T[weapon === 'blade' ? 'b0' : 'g0'];
}
const MOT = {
  blade: { auto: 0.42, rush: 0.3, strike: 0.28, hold: 0.55, twist: 0.55, arm: 1.35, raise: 0.55, lunge: 7, lean: 0.16 },
  // strike：振り抜くまで（全体の何割か）、hold：振り抜いた形で止まる所まで、twist：体のひねり、arm：腕の振り、lunge：前への踏み込み
  laser: { kick: 0.11, arm: 0.26, back: 2.2, lean: 0.07 },   // 撃つたびの反動：時間（秒）・腕の跳ね・体が下がる量・のけぞり
};
const AIM = {
  turn: 14,     // 構えた向きが敵へ回る速さ（ラジアン/秒。半回転で約0.22秒）
  fire: 0.14,   // 銃口と敵の向きの差がこれ以下なら撃つ
  hold: 0.45,   // 敵が射程から消えても、構えを保つ時間（秒）
};
// ドロイドの2つの攻撃。ワープのような踏み込みはやめ、歩いて間合いに入ってから構える（どこが斬られるか、構えた時点で決まる）
const DROID_ATK = {
  v: { name: '縦斬り', reach: 104, w: 30, windup: 0.72, dmg: 14 },   // 前へまっすぐ、細長く。横へ避ける
  h: { name: '横薙ぎ', reach: 64, arc: 1.25, windup: 0.56, dmg: 11 }, // 近くを広く。後ろへ避ける
  vRate: 0.5,   // 両方届くときに縦斬りを選ぶ割合
};
// レオの攻撃が、いまの攻撃の範囲に入っているか（m：余裕）
function droidHits(e, x, y, r, m = 0) {
  const A = DROID_ATK[e.atk || 'h'], dx = x - e.x, dy = y - e.y;
  if (e.atk === 'v') { const f = dx * Math.cos(e.face) + dy * Math.sin(e.face), sd = -dx * Math.sin(e.face) + dy * Math.cos(e.face); return f > -r && f < A.reach + r + m && Math.abs(sd) < A.w / 2 + r + m; }
  return Math.hypot(dx, dy) < A.reach + r + m && Math.abs(angDiff(e.face, Math.atan2(dy, dx))) < A.arc;
}
const FOE = {
  drone: { hp: 22, r: 14, speed: 62, keep: 230, charge: 0.78, lock: 0.3, cool: [1.6, 2.6], shotDmg: 7, shotSpeed: 235, spread: 0.24, burst: 0.4 },
  droid: { hp: 50, r: 16, speed: 73, reach: 58, windup: 0.62, lock: 0.3, arc: 0.8, counter: 0.3, dmg: 12, cool: [0.9, 1.6], lunge: 0, combo: 0.45, feint: 0.3, feintT: 0.32, recover: 0.9, whiff: 1.4, hold: 125 },
  eyeFlash: 0.28,   // 攻撃の直前に目が光る時間
  openK: 1.5,       // 攻撃のあとの隙（open）に受けるダメージ（何倍か）
  droneOpen: 0.7,   // ドローン：撃ったあと、止まって冷える時間（隙）
};
// 攻撃の順番：同時に攻撃の構え（ため）に入れる敵の数。ほかの敵は間合いの外で待つ
// 敵が増えても予兆が重なりすぎず、回避の連発ではなく位置取りで捌けるようにする
// 予兆の長さ：はじめの章ほど長く、慣れたころに今の長さ（ステージの tele。oh_meta.js の STAGES）
const teleK = () => (H && H.teleK) || 1;
const ATK = { base: 1, per: 4, max: 3 };   // 同時の数 = base + 敵の数/per（max まで）
function atkSlots() { const n = H.enemies.filter(e => e.kind !== 'boss' && e.spawnT <= 0).length; return Math.min(ATK.max, ATK.base + Math.ceil(n / ATK.per)); }
function attacking() { let n = 0; for (const e of H.enemies) if (e.kind !== 'boss' && (e.st === 'windup' || e.st === 'strike' || e.st === 'charge')) n++; return n; }
function mayAttack() { return H.rush > 0 || attacking() < atkSlots(); }
const ARENA = { w: 1400, h: 2200 };

// ---------- エデンの解析（3つの型）。設計書 5-2 ----------
const OH_TYPES = {
  blade: { name: 'ブレード型', foe: '近接警戒', foeLong: '反撃し、距離をとる', col: '#7fe8ff' },
  laser: { name: 'レーザー型', foe: '射撃対策', foeLong: '横に避け、障壁で弱める', col: '#ffd36b' },
  evade: { name: '回避型', foe: '回避先予測', foeLong: '回避の癖を読んで撃ち、斬るタイミングをずらす', col: '#c9a6ff' },
};
const OH_KEYS = ['blade', 'laser', 'evade'];
const OH_W = { dodge: ['evade', 1.6], just: ['evade', 1.0] };
// rate：武器ごとの解析の進みやすさ。レーザーは遠くから撃ち続けるので「攻撃している時間」が長い。ブレードは近づいたときだけ。
// そのままだとレーザーばかり早く読まれるので、時間あたりの重みを変えて、ふつうに戦えばどちらも同じくらいで読まれるようにする
const OH_RATE = { blade: 1.6, laser: 0.6 };
const OH_P = { half: 8, attackPerSec: 1.0, min: 4, hold: 1.0, gap: 3, unreadTop: 0.5, unreadGap: 0.15 };

const OEDEN = {
  reset() {
    this.sc = { blade: 0, laser: 0, evade: 0 }; this.all = { blade: 0, laser: 0, evade: 0 };
    this.state = 'scan'; this.cand = 'scan'; this.candT = 0; this.changedAt = -99; this.seen = new Set(); this.flashT = 0;
  },
  add(k, v) { this.sc[k] += v; this.all[k] += v; },
  ev(k) { const w = OH_W[k]; if (w) this.add(w[0], w[1]); },
  shares(src = this.sc) {
    const tot = OH_KEYS.reduce((a, k) => a + src[k], 0);
    return { tot, list: OH_KEYS.map(k => ({ k, v: src[k], r: tot ? src[k] / tot : 0 })).sort((a, b) => b.v - a.v) };
  },
  is(k) { return this.state === k; },
  update(dt) {
    this.flashT = Math.max(0, this.flashT - dt);
    if (!H.enemies.length || H.pl.dead) return;
    const decay = Math.pow(0.5, dt / OH_P.half);
    for (const k of OH_KEYS) this.sc[k] *= decay;
    // 武器で攻撃しているあいだ、その武器の点数
    if (H.t - H.pl.lastAtk < 0.6) this.add(H.pl.weapon, OH_P.attackPerSec * OH_RATE[H.pl.weapon] * dt);
    const { tot, list } = this.shares();
    let cand;
    if (tot < OH_P.min) cand = this.state;
    else if (list[0].r < OH_P.unreadTop && list[0].r - list[1].r < OH_P.unreadGap) cand = 'unread';
    else cand = list[0].k;
    if (cand !== this.cand) { this.cand = cand; this.candT = 0; } else this.candT += dt;
    if (cand !== this.state && this.candT >= OH_P.hold && H.t - this.changedAt >= OH_P.gap) this.set(cand);
  },
  set(s) {
    this.state = s; this.changedAt = H.t; this.flashT = 0.8;
    if (typeof edenFx === 'function') edenFx(s);   // 解析のエフェクト（oh_fx.js）
    const p = H.pl, T = OH_TYPES[s];
    if (T) {
      this.seen.add(s);
      ohPop(p.x, p.y - 46, 'EDEN  ANALYZED', T.col, 1.8, tr(T.name));
      SFX.alarm(); buzz(20);
    } else if (s === 'unread') {
      ohPop(p.x, p.y - 46, 'EDEN  UNREADABLE', '#c9b6ff', 1.8);
      SFX.just();
    }
  },
};

// ---------- 状態 ----------
let H;
function ohNew() {
  H = {
    t: 0, parts: 0, mode: 'survive', time: OP.time, foeMax: 0, foeGap: 0, bossDown: 0, rush: 0, rushHits: 0, tapCd: 0, shake: 0, flash: 0, over: false, spawnT: 1.2,
    pl: { x: ARENA.w / 2, y: ARENA.h / 2, r: OP.r, vx: 0, vy: 0, face: -Math.PI / 2, hp: OP.hp + GEAR.hp, maxhp: OP.hp + GEAR.hp, weapon: 'blade', cd: 0, lastAtk: -9,
          dodge: 0, dodgeCd: 0, readyT: 0, lag: 0, dodgeAt: -9, dx: 0, dy: -1, inv: 0, justDone: false, swing: 0, swingFace: 0, swingAt: -9, swingT: 0.4, swingDir: 1, aimT: 0, swapT: 0, dead: false },
    enemies: [], shots: [], fx: [], pops: [], dmgs: [],
    stats: { kills: 0, dodges: 0, justs: 0, swaps: 0, hits: 0, blade: 0, laser: 0, chain: 0 },
    habit: { left: 0, right: 0, back: 0 },   // 回避の癖（いちばん近い敵から見て、どちらへ避けたか）。エデンの回避先予測が使う
  };
  OEDEN.reset();
}
// 戦闘中の文字：text は英語の見出し、sub は小さな説明（言語に合わせる）。描き方は oh_fx.js の drawBattleText
function ohPop(x, y, text, col, life = 1, sub = '', big = false) { H.pops.push({ x, y, text, sub, col, big, t: life, life }); }
// ダメージの数字。kind：'blade' | 'laser' | 'pl'（レオが受けた）、weak：対策で弱まった
function dmgPop(x, y, v, kind, weak) {
  const big = kind === 'blade', life = kind === 'laser' ? 0.55 : 0.8;
  H.dmgs.push({ x: x + rr(-10, 10), y: y + rr(-6, 6), v: Math.max(1, Math.round(v)), kind, weak, big, t: life, life, vx: rr(-25, 25) });
  if (H.dmgs.length > 40) H.dmgs.shift();
}
function ohSpark(x, y, n, col) {
  for (let i = 0; i < n; i++) { const a = rr(0, 6.28), s = rr(80, 340); H.fx.push({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rr(0.15, 0.4), life: 0.4, col }); }
}
function nearestFoe(x, y, maxd) {
  let best = null, bd = maxd;
  for (const e of H.enemies) { if (e.spawnT > 0) continue; const d = Math.hypot(e.x - x, e.y - y) - e.r; if (d < bd) { bd = d; best = e; } }
  return best;
}
function inArena(o, r) { o.x = clamp(o.x, r + 20, ARENA.w - r - 20); o.y = clamp(o.y, r + 20, ARENA.h - r - 20); }

// ---------- 1フレーム ----------
function ohUpdate(rdt) {
  if (H.over) return;
  H.t += rdt;
  if (H.rush > 0) { H.rush -= rdt; if (H.rushWait > 0) { H.rushWait -= rdt; if (H.rushWait <= 0) rushReady(); } if (H.rush <= 0) rushEnd(); }
  if (H.rushNext && !H.rushRdy && H.t >= H.rushNext) {   // ラッシュがまた出せる：足もとの外の輪が光る
    H.rushRdy = true; const p = H.pl; H.fx.push({ k: 'ready', x: p.x, y: p.y, t: 0.3, life: 0.3 }); tone('sine', 1320, 1980, 0.07, 0.05);
  }
  GES.rush = H.rush > 0;   // ラッシュ中は、タップを攻撃として読む（oh_input.js）
  const wdt = rdt * rushK();
  updatePl(rdt);
  spawnFoes(wdt);
  for (const e of H.enemies) updateFoe(e, wdt);
  spreadFoes();
  updateShots(wdt, rdt);
  H.enemies = H.enemies.filter(e => e.hp > 0);
  OEDEN.update(rdt);
  for (const f of H.fx) { f.t -= rdt; if (f.vx !== undefined) { f.x += f.vx * rdt; f.y += f.vy * rdt; f.vx *= 0.9; f.vy *= 0.9; } }
  H.fx = H.fx.filter(f => f.t > 0);
  for (const q of H.pops) { q.t -= rdt; q.y -= rdt * 26; }
  H.pops = H.pops.filter(q => q.t > 0);
  for (const d of H.dmgs) { d.t -= rdt; d.x += d.vx * rdt; }
  H.dmgs = H.dmgs.filter(d => d.t > 0);
  H.shake = Math.max(0, H.shake - rdt * 30); H.flash = Math.max(0, H.flash - rdt * 3);
  if (H.bossDown > 0) { H.bossDown -= rdt; if (H.bossDown <= 0) H.over = 'clear'; }
  if (H.mode !== 'boss' && H.t >= H.time) { H.over = 'clear'; }
}

function updatePl(dt) {
  const p = H.pl;
  if (p.dead) return;
  const wasCd = p.dodgeCd > 0; p.readyT = Math.max(0, p.readyT - dt);
  p.inv = Math.max(0, p.inv - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt);
  if (wasCd && p.dodgeCd <= 0) { p.readyT = 0.35; tone('sine', 2100, 2300, 0.06, 0.035); }   // 回避の準備ができた：足もとの輪が光る
  p.lag = Math.max(0, p.lag - dt);
  p.swing = Math.max(0, p.swing - dt); p.aimT = Math.max(0, p.aimT - dt); p.swapT = Math.max(0, p.swapT - dt);
  // 入力
  let mx = GES.mx, my = GES.my;
  const km = keyMove(); if (km) { mx = km.x; my = km.y; }
  if (GES.swap) {
    GES.swap = false;
    p.weapon = p.weapon === 'blade' ? 'laser' : 'blade'; p.cd = Math.min(p.cd, 0.15); p.combo = 0; p.chg = 0; p.swapT = 0.5; H.stats.swaps++;
    ohPop(p.x, p.y - 34, p.weapon === 'blade' ? 'BLADE' : 'LASER', p.weapon === 'blade' ? '#bfe9ff' : '#e8d9a8', 0.9);
    tone('triangle', p.weapon === 'blade' ? 900 : 1400, p.weapon === 'blade' ? 1500 : 800, 0.12, 0.12); buzz(12);
  }
  if (GES.dodge) {
    let d = GES.dodge; GES.dodge = null;
    if (d === 'move') { const m = Math.hypot(mx, my); d = m ? { dx: mx / m, dy: my / m } : { dx: Math.cos(p.face), dy: Math.sin(p.face) }; }
    if (p.dodgeCd <= 0 && p.dodge <= 0) {
      p.dodge = DODGE.time; p.dodgeCd = DODGE.cool * GEAR.dodgeK + DODGE.time; p.dodgeMax = p.dodgeCd; p.dodgeAt = H.t; p.justDone = false; p.dx = d.dx; p.dy = d.dy;
      p.inv = DODGE.inv; H.stats.dodges++; OEDEN.ev('dodge');
      SFX.dash(); buzz(10); learnDodge(p, d);
      if (justNear(p)) { p.justDone = true; H.stats.justs++; OEDEN.ev('just'); rushTry(); }
      // 回避先予測：狙っているドローンが、回避の行き先に狙いを移す
      if (OEDEN.is('evade')) for (const e of H.enemies) if (e.kind === 'drone' && e.st === 'charge') e.predict = { x: p.x + d.dx * DODGE.speed * DODGE.time, y: p.y + d.dy * DODGE.speed * DODGE.time };
    } else if (p.dodgeCd > 0) ohPop(p.x, p.y - 30, 'RECOVERING', '#9aa6bd', 0.6);
  }
  // 移動
  if (p.dodge > 0) {
    p.dodge -= dt; p.vx = p.dx * DODGE.speed; p.vy = p.dy * DODGE.speed;
    if (p.dodge <= 0) p.lag = DODGE.lag;
    if (Math.random() < 0.7) H.fx.push({ k: 'ghost', x: p.x, y: p.y, t: 0.22, life: 0.22 });
  } else if (p.lag > 0) { p.vx = p.vy = 0; }
  else { p.vx = mx * OP.speed; p.vy = my * OP.speed; }
  p.x += p.vx * dt; p.y += p.vy * dt; inArena(p, OP.r);
  // レーザーを構えているあいだは、向きを変えずに動く（後ろへ下がりながら撃てる）
  if (p.weapon !== 'blade' && p.swapT <= 0 && p.dodge <= 0 && !(H.rush > 0)) {
    const t = nearestFoe(p.x, p.y, WEAPON.laser.range);
    if (t) {
      p.aimT = AIM.hold;
      const d = angDiff(p.face, angTo(p, t)), step = AIM.turn * dt;
      p.face += Math.abs(d) < step ? d : Math.sign(d) * step;
    }
  }
  if (p.weapon === 'blade') p.aimT = 0;
  if (Math.hypot(mx, my) > 0.1 && p.swing <= 0 && p.aimT <= 0) p.face = Math.atan2(my, mx);

  // ラッシュ中のタップ攻撃
  H.tapCd = Math.max(0, H.tapCd - dt);
  if (H.rush <= 0 || H.rushWait > 0 || H.rushHits >= rushCap()) GES.taps = 0;
  else if (GES.taps > 0 && H.tapCd <= 0) { GES.taps = Math.min(GES.taps - 1, RUSH.tapBuf); rushTap(p); }
  // 自動攻撃
  p.cd -= dt;
  const W = WEAPON[p.weapon];
  // ラッシュ中は、自動で攻撃しない（止まった世界では、タップの一撃だけが届く。何回で倒せるかが分かるように）
  if (p.cd <= 0 && p.dodge <= 0 && !(H.rush > 0)) {
    const t = nearestFoe(p.x, p.y, W.range);
    // レーザーは、構えた銃口が敵へ向いてから撃つ（弾は構えた向きへ出る）
    if (t && p.weapon !== 'blade' && Math.abs(angDiff(p.face, angTo(p, t))) > AIM.fire) p.cd = 0.02;
    else if (t) {
      if (H.t - p.lastAtk > COMBO.reset) p.combo = 0;   // 手が止まったら、最初の段から
      const C = p.weapon === 'blade' ? comboOf('blade') : [{ gap: 0.13 }], st = C[(p.combo || 0) % C.length], last = (p.combo || 0) % C.length === C.length - 1;
      p.combo = ((p.combo || 0) + 1) % C.length; p.comboStep = st;
      p.cd = st.gap; p.lastAtk = H.t; if (p.weapon === 'blade') p.face = angTo(p, t);
      if (p.weapon === 'blade') {
        const arc = W.arc * (st.arc ? st.arc / W.arc : 1), R = W.range * (st.range || 1), hv = st.mo !== 'l' && st.mo !== 't';
        const swT = { l: 0.34, t: 0.3, h: 0.62, s: 0.6, w: 0.7 }[st.mo] || MOT.blade.auto;
        p.swing = 0.18; p.swingFace = p.face; p.swingAt = H.t; p.swingT = swT; p.swingMo = st.mo; p.swingDir = -(p.swingDir || -1);   // 左右に交互に振る
        SFX.slash(hv ? 2 : st.mo === 't' ? 1 : 0); if (hv) H.shake = Math.max(H.shake || 0, last ? 4 : 2.5);
        H.fx.push({ k: 'slash', x: p.x, y: p.y, a: p.face, t: hv ? 0.24 : 0.16, life: hv ? 0.24 : 0.16, arc, R, mo: st.mo, dir: p.swingDir });
        for (const e of H.enemies) {
          if (e.spawnT > 0) continue;
          if (Math.hypot(e.x - p.x, e.y - p.y) - e.r < R && Math.abs(angDiff(p.face, angTo(p, e))) < arc) {
            hurtFoe(e, W.dmg * st.k * GEAR.bladeK, angTo(p, e), 'blade');
            const pu = st.push || W.push * (st.mo === 't' ? 0.6 : 1), pa = angTo(p, e);
            if (e.kind !== 'boss') { e.x += Math.cos(pa) * pu; e.y += Math.sin(pa) * pu; }
          }
        }
      } else {
        const G = gunOf(); p.cd = G.every;
        // チャージ型：撃っているあいだに光がたまり、満ちたら次の1発が大きな星になる
        const big = G.type === 'charge' && (p.chg || 0) >= G.full;
        if (G.type === 'charge') p.chg = big ? 0 : (p.chg || 0) + G.every;
        const a = p.face + rr(-0.03, 0.03), sp = W.speed * (big ? G.bigSp : G.sp || 1), k = big ? G.bigK : G.k;
        H.shots.push({ from: 'pl', x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: big ? G.bigR : G.r || 3, t: 0.5 * W.speed / sp,
          dmg: W.dmg * k * GEAR.laserK, pierce: G.pierce || big ? [] : null, big: big ? G.bigR : G.type === 'power' ? G.r : G.type === 'pierce' ? 1.5 : 0, gun: G.type, push: G.push || 0 });
        p.kickK = big ? 2.6 : G.type === 'power' ? 1.7 : 1; SFX.laser();
        if (big) { H.shake = Math.max(H.shake || 0, 3); SFX.laser(); tone('sine', 900, 300, 0.25, 0.1); H.fx.push({ k: 'ring', x: p.x, y: p.y, r: 40, t: 0.25, life: 0.25 }); }
      }
    } else p.cd = 0.05;
  }
}

// 回避の癖を覚える：いちばん近い敵から見て、左・右・うしろのどれへ避けたか（だんだん忘れる）
function learnDodge(p, d) {
  const e = nearestFoe(p.x, p.y, 600); if (!e) return;
  const a = angTo(e, p), fx = Math.cos(a), fy = Math.sin(a);   // 敵からレオへの向き
  const along = d.dx * fx + d.dy * fy, side = -d.dx * fy + d.dy * fx;
  const k = along > 0.6 ? 'back' : side > 0 ? 'right' : 'left';
  for (const n in H.habit) H.habit[n] *= 0.85;
  H.habit[k] += 1;
}
// 癖から読んだ「次に避ける先」。まだ癖が見えなければ null
function habitPoint(p, e) {
  const h = H.habit, tot = h.left + h.right + h.back;
  if (tot < 2.5) return null;
  const k = Object.keys(h).sort((a, b) => h[b] - h[a])[0];
  if (h[k] / tot < 0.45) return null;   // 癖がばらけていれば、読めない
  const a = angTo(e, p), D = DODGE.speed * DODGE.time;
  const dir = k === 'back' ? a : a + (k === 'right' ? Math.PI / 2 : -Math.PI / 2);
  return { x: p.x + Math.cos(dir) * D, y: p.y + Math.sin(dir) * D };
}

// 敵がダメージを受ける。エデンの対策で弱まることがある（無効にはしない）
// エデンの対策（EDEN_K）：解析された武器は、正面から当てるとほとんど通らない。
// 崩し方は4つ：①背後・横から当てる ②攻撃のあとの隙（OPEN）を突く ③武器を持ちかえる ④ラッシュ（ジャスト回避のごほうび。対策を貫く）
const EDEN_K = { parry: 0.2, barrier: 0.2, droneBarrier: 0.35 };
// 対策に当たったとき：解析が変わるごとに1回だけ、崩し方をそっと示す
function edenHint() {
  if (H.edenHint === OEDEN.changedAt) return; H.edenHint = OEDEN.changedAt;
  const p = H.pl; ohPop(p.x, p.y - 58, 'RESISTED', '#ff8a96', 1.6, tr(OEDEN.is('blade') ? '背後・隙・レーザーで崩せ' : '背後・隙・ブレードで崩せ'));
}
function hurtFoe(e, dmg, ang, weapon, rush = false) {
  if (e.hp <= 0) return;
  const front = Math.abs(angDiff(e.face, ang + Math.PI)) < 1.2;
  let k = 1, label = null;
  if (!rush && !(e.open > 0)) {
    if (weapon === 'blade' && OEDEN.is('blade') && e.kind === 'droid' && front && e.st !== 'strike') { k = EDEN_K.parry; label = 'PARRIED'; }
    if (weapon === 'laser' && OEDEN.is('laser') && e.kind === 'droid' && front) { k = EDEN_K.barrier; label = 'BARRIER'; }
    if (weapon === 'laser' && OEDEN.is('laser') && e.kind === 'drone' && front) { k = EDEN_K.droneBarrier; label = 'BARRIER'; }
    if (k < 1) { edenHint(); e.guardT = 0.35; }
  }
  if (e.kind === 'boss') [k, label] = bossDmgK(e, ang, weapon, rush);
  else if (e.open > 0) { k = FOE.openK; label = 'OPEN'; }   // 攻撃のあとの隙：対策も効かず、よく通る
  e.hp -= dmg * k; e.hurt = 0.1; H.stats[weapon]++;
  dmgPop(e.x, e.y, dmg * k, weapon, k < 1);
  if (k > 1) H.dmgs[H.dmgs.length - 1].big = true;
  ohSpark(e.x, e.y, k < 1 ? 3 : 6, k < 1 ? '#9fd8ff' : '#ffffff');
  if (label && (e.labelT || 0) < H.t) { e.labelT = H.t + 0.8; ohPop(e.x, e.y - 26, label, '#bfe9ff', 0.7); }
  SFX.hit();
  if (e.hp <= 0) {
    H.stats.kills++; SFX.boom(); H.shake = Math.max(H.shake, 5);
    if (e.kind === 'boss') { bossDown(e); return; }
    killFx(e);   // 一瞬光って、白銀の破片と粒に砕ける（oh_fx.js）
    if (rnd() < 0.06) H.fx.push({ k: 'tea', x: e.x, y: e.y, t: 12, life: 12 });   // お茶：拾うと回復
    dropParts(e.x, e.y, PART.drop[e.kind] || 1);
    return;
  }
  // 近接警戒：斬られたドロイドが、すばやく反撃する
  if (!rush && weapon === 'blade' && OEDEN.is('blade') && e.kind === 'droid' && !(e.open > 0) && (e.st === 'walk' || e.st === 'recover') && rnd() < 0.45) {
    e.st = 'windup'; e.t = e.wt = FOE.droid.counter; e.counter = true; e.atk = 'h'; e.lock = null; eyeOn(e);
  }
}

// ---------- 敵 ----------
function spawnFoes(dt) {
  H.spawnT -= dt;
  // 設定画面：foeMax＝同時に出る最大の数、foeGap＝出てくる間隔（秒。時間がたつと最後は4割まで短くなる）
  if (H.mode === 'boss') return;   // ボス戦では、ボスが呼ぶ分だけ
  const sv = H.t0 != null, total = (H.t0 || 0) + H.t;   // サバイバー：通算の時間で、敵が増えて間隔が短くなる
  const max = Math.round((H.foeMax || GCFG.foeMax || 6) * (sv ? Math.min(SURVIVOR.maxK, 1 + total / SURVIVOR.grow) : 1));   // ステージで決まっていれば、そちらを使う
  if (H.spawnT > 0 || H.enemies.length >= max) return;
  const prog = sv ? Math.min(1, total / SURVIVOR.gapAll) : Math.min(1, H.t / H.time);
  H.spawnT = (H.foeGap || GCFG.foeGap || 3) * lerp(1, 0.4, prog);
  const n = Math.min(max - H.enemies.length, 1 + (rnd() < prog ? 1 : 0) + (rnd() < prog * 0.5 ? 1 : 0));
  const p = H.pl;
  for (let i = 0; i < n; i++) {
    const a = rr(0, Math.PI * 2), d = rr(480, 600);
    const kind = rnd() < 0.42 ? 'drone' : 'droid', D = FOE[kind];
    const e = { kind, x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, hp: D.hp, maxhp: D.hp, r: D.r, st: kind === 'drone' ? 'idle' : 'walk',
      t: rr(0.8, 1.6), face: a + Math.PI, spawnT: 0.5, hurt: 0, orbit: rnd() < 0.5 ? 1 : -1, sideCd: 0, bob: rr(0, 6), eyeF: 0, burstN: 0, combo: 0 };
    inArena(e, e.r);
    H.enemies.push(e);
  }
}
// 敵どうしが重ならないように、少しずつ押し離す（同じ場所から攻撃が重なって来ないように）
function spreadFoes() {
  const L = H.enemies;
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const a = L[i], b = L[j]; if (a.kind === 'boss' || b.kind === 'boss' || a.spawnT > 0 || b.spawnT > 0) continue;
    const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), m = a.r + b.r + 18;
    if (d > 0.01 && d < m) { const k = (m - d) / d * 0.25; a.x -= dx * k; a.y -= dy * k; b.x += dx * k; b.y += dy * k; }
  }
}
function updateFoe(e, dt) {
  if (e.kind === 'boss') return updateBoss(e, dt);   // oh_boss.js
  const p = H.pl, D = FOE[e.kind];
  e.hurt = Math.max(0, e.hurt - dt); e.open = Math.max(0, (e.open || 0) - dt); e.eyeF = Math.max(0, (e.eyeF || 0) - dt); e.bob += dt * 3; e.sideCd = Math.max(0, e.sideCd - dt);
  if (e.spawnT > 0) { e.spawnT -= dt; return; }
  const dp = Math.hypot(p.x - e.x, p.y - e.y), ang = angTo(e, p);
  const fast = OEDEN.is('evade') ? 1.25 : 1;
  if (e.side > 0) {   // 射撃対策：横へステップ
    e.side -= dt; e.x += e.sx * 380 * dt; e.y += e.sy * 380 * dt; inArena(e, e.r); return;
  }
  if (e.kind === 'drone') {
    if (e.st !== 'charge') e.face = ang;
    const keep = D.keep * (OEDEN.is('blade') ? 1.4 : 1);
    const want = keep - dp, s = Math.abs(want) > 30 ? Math.sign(want) : 0;
    let mx = -Math.cos(ang) * s - Math.sin(ang) * 0.5 * e.orbit, my = -Math.sin(ang) * s + Math.cos(ang) * 0.5 * e.orbit;
    const sp = D.speed * fast * (e.st === 'charge' || e.open > 0 ? 0.2 : 1);   // ためているあいだと、撃ったあとの隙は、ほぼ止まる
    e.x += mx * sp * dt; e.y += my * sp * dt; inArena(e, e.r);
    e.t -= dt;
    if (e.st === 'idle' && e.t <= 0 && dp < 520 && !p.dead && !mayAttack()) e.t = rr(0.3, 0.6);   // 順番待ち
    else if (e.st === 'idle' && e.t <= 0 && dp < 520 && !p.dead) { e.st = 'charge'; e.t = e.wt = D.charge * teleK(); e.predict = null; eyeOn(e); }
    else if (e.st === 'charge') {
      if (e.t > D.lock * teleK()) {   // 撃つ直前は向きを固める（ここで横へ動けば、移動だけで避けられる）
        // 回避先予測：動いている向きの先を狙う。回避した直後は、回避の行き先を狙う
        if (e.predict) e.face = Math.atan2(e.predict.y - e.y, e.predict.x - e.x);
        else if (OEDEN.is('evade')) { const k = dp / D.shotSpeed; e.face = Math.atan2(p.y + p.vy * k - e.y, p.x + p.vx * k - e.x); }
        else e.face = ang;
      }
      if (e.t <= 0) {
        e.st = 'idle'; e.t = rr(...D.cool); e.open = FOE.droneOpen;
        // 3方向に撃つ。ときどき、続けて2発を追い撃ちする
        for (const k of [-1, 0, 1]) droneShot(e, e.face + k * D.spread);
        // 回避先予測：覚えた回避の癖の先へ、もう1発置いておく
        if (OEDEN.is('evade')) { const h = habitPoint(p, e); if (h) droneShot(e, Math.atan2(h.y - e.y, h.x - e.x)); }
        if (rnd() < D.burst) { e.burstN = 2; e.burstT = 0.16; }
      }
    }
    if (e.burstN > 0 && e.st === 'idle') {
      e.burstT -= dt;
      if (e.burstT <= 0) { e.burstN--; e.burstT = 0.16; droneShot(e, angTo(e, p)); }
    }
  } else {
    if (e.st === 'walk' || e.st === 'recover') {
      e.face = ang; e.t -= dt;
      // 近接警戒：攻撃のあとは少し下がる
      const back = e.st === 'recover' && OEDEN.is('blade');
      if (back) { e.x -= Math.cos(ang) * D.speed * 0.8 * dt; e.y -= Math.sin(ang) * D.speed * 0.8 * dt; }
      else if (e.st === 'walk' && e.t <= 0 && !mayAttack() && dp < D.hold + 40) {
        // 順番待ち：間合い（hold）の外で、レオのまわりをゆっくりまわる
        const out = dp < D.hold ? -1 : 0;
        e.x += (-Math.sin(ang) * e.orbit * 0.6 + Math.cos(ang) * out) * D.speed * dt; e.y += (Math.cos(ang) * e.orbit * 0.6 + Math.sin(ang) * out) * D.speed * dt;
      }
      else if (dp > (e.want === 'v' ? DROID_ATK.v.reach - 20 : DROID_ATK.h.reach - 14)) { e.x += Math.cos(ang) * D.speed * fast * dt; e.y += Math.sin(ang) * D.speed * fast * dt; }
      inArena(e, e.r);
      if (e.t <= 0 && e.st === 'recover') { e.st = 'walk'; e.t = rr(...D.cool); }
      // 少し離れていても、踏み込み斬りで届く
      else if (e.t <= 0 && dp < DROID_ATK.v.reach - 8 && !p.dead && mayAttack() && (e.want = e.want || (rnd() < DROID_ATK.vRate ? 'v' : 'h')) && (e.want === 'v' || dp < DROID_ATK.h.reach - 8)) {
        // 選んだ攻撃が届く所まで歩いてから構える（横薙ぎを選んだら、近づくまで構えない）
        e.atk = e.want; e.want = null;
        e.st = 'windup'; e.t = DROID_ATK[e.atk].windup * teleK(); e.counter = false; e.combo = 0; e.lock = null; eyeOn(e);
        // 回避先予測：回避が多い相手には、ときどき斬るタイミングをずらす（早めの回避を空振りさせる）
        e.feint = OEDEN.is('evade') && rnd() < D.feint; if (e.feint) e.t += D.feintT; e.wt = e.t;
      }
    } else if (e.st === 'windup') {
      e.t -= dt;
      if (e.feint && e.t <= DROID_ATK[e.atk || 'h'].windup * teleK() * 0.75) { e.feint = false; eyeOn(e, 0.8); }   // ずらした分のあとで、もう一度目が光る
      // 斬る直前（lock 秒前）に、向きと踏み込む先を固める。そこから横やうしろへ動けば、移動だけでかわせる
      if (e.t > D.lock * teleK()) e.face = ang;
      else if (!e.lock) e.lock = { x: p.x, y: p.y };
      if (e.t <= 0) {
        // その場で斬る（踏み込みのワープはなし）
        e.st = 'strike'; e.t = 0.12;
        H.fx.push({ k: 'arc', x: e.x, y: e.y, a: e.face, atk: e.atk || 'h', t: 0.18, life: 0.18 });
        e.whiff = !droidHits(e, p.x, p.y, p.r);
        if (!e.whiff) hitPl(DROID_ATK[e.atk || 'h'].dmg, e.face);
      }
    } else if (e.st === 'strike') {
      e.t -= dt;
      if (e.t <= 0) {
        // 二段斬り：ときどき、すぐもう一度斬る
        // 二段目は、一段目が当たったときだけ（空振りさせれば、続けて斬られない）
        if (e.combo === 0 && !e.counter && !e.whiff && rnd() < D.combo) { e.combo = 1; e.atk = e.atk === 'v' ? 'h' : 'v'; e.st = 'windup'; e.t = e.wt = 0.36 * teleK(); e.lock = null; e.feint = false; eyeOn(e, 0.8); }   // 二段目は、もう一方の斬り方
        else {
          // 攻撃のあとの隙（open）：空振りすると、長くよろける。誘って空振りさせ、隙を斬る
          e.st = 'recover'; e.t = e.whiff ? D.whiff : D.recover; e.open = e.t;
          if (e.whiff) ohPop(e.x, e.y - 30, 'OPEN', '#ecebe8', 0.8);
        }
      }
    }
  }
}
function droneShot(e, a) {
  const D = FOE.drone;
  H.shots.push({ from: 'en', x: e.x + Math.cos(a) * 16, y: e.y + Math.sin(a) * 16, vx: Math.cos(a) * D.shotSpeed / Math.sqrt(teleK()), vy: Math.sin(a) * D.shotSpeed / Math.sqrt(teleK()), r: 7, t: 3, dmg: D.shotDmg });
  if (H.t - (H.shotSnd || -9) > 0.06 || H.t < (H.shotSnd || 0)) { H.shotSnd = H.t; SFX.droneShot(); }   // 一度に何発撃っても、音は1つ
}
// 電撃型：当たった敵から、近い順に chain 体まで電撃が跳ぶ（強さは chainK 倍）
function shockChain(from, dmg) {
  const G = GUN.g3; let cur = from; const hit = [from];
  for (let i = 0; i < G.chain; i++) {
    let best = null, bd = G.chainR;
    for (const e of H.enemies) { if (hit.includes(e) || e.hp <= 0 || e.spawnT > 0) continue; const d = Math.hypot(e.x - cur.x, e.y - cur.y); if (d < bd) { bd = d; best = e; } }
    if (!best) break;
    H.fx.push({ k: 'zap', x: cur.x, y: cur.y, x2: best.x, y2: best.y, t: 0.16, life: 0.16, seed: rnd() * 99 });
    hurtFoe(best, dmg * G.chainK, angTo(cur, best), 'laser'); hit.push(best); cur = best;
  }
  if (hit.length > 1 && H.t - (H.zapSnd || -9) > 0.08) { H.zapSnd = H.t; noise(0.05, 0.08, 6000, 2); }
}
function updateShots(dt, rdt = dt) {
  const p = H.pl;
  for (const s of H.shots) {
    const sd = s.from === 'pl' ? rdt : dt;   // レオの弾は、ラッシュのスローの影響を受けない
    s.x += s.vx * sd; s.y += s.vy * sd; s.t -= sd;
    if (s.from === 'en') {
      if (!p.dead && Math.hypot(s.x - p.x, s.y - p.y) < s.r + p.r) { if (hitPl(s.dmg, Math.atan2(s.vy, s.vx)) !== 'none') s.t = 0; }
    } else {
      for (const e of H.enemies) {
        if (e.hp <= 0 || e.spawnT > 0) continue;
        const d = Math.hypot(s.x - e.x, s.y - e.y);
        // 射撃対策：向かってくるレーザーを、横へステップしてかわす
        if (OEDEN.is('laser') && H.rush <= 0 && e.kind !== 'boss' && d < 110 && d > e.r + 8 && e.sideCd <= 0 && !e.side && e.st !== 'strike' && e.st !== 'windup') {
          e.sideCd = 1.4;
          if (rnd() < 0.45) { const a = Math.atan2(s.vy, s.vx) + (rnd() < 0.5 ? 1 : -1) * Math.PI / 2; e.sx = Math.cos(a); e.sy = Math.sin(a); e.side = 0.16; ohPop(e.x, e.y - 26, 'EVADED', '#d8c79a', 0.6); }
        }
        if (d < s.r + e.r) {
          if (s.pierce) { if (s.pierce.includes(e)) continue; s.pierce.push(e); hurtFoe(e, s.dmg, Math.atan2(s.vy, s.vx), 'laser'); continue; }   // 貫通弾：同じ敵には1度だけ
          hurtFoe(e, s.dmg, Math.atan2(s.vy, s.vx), 'laser'); s.t = 0;
          if (s.push && e.kind !== 'boss') { const a = Math.atan2(s.vy, s.vx); e.x += Math.cos(a) * s.push; e.y += Math.sin(a) * s.push; }   // 高出力：押し返す
          if (s.gun === 'shock') shockChain(e, s.dmg);   // 電撃：近くの敵へ跳ぶ
          break;
        }
      }
    }
  }
  H.shots = H.shots.filter(s => s.t > 0);
  // パーツを拾う（近くのものは吸い寄せられる）
  for (const f of H.fx) {
    if (f.k !== 'part' || p.dead) continue;
    const d = Math.hypot(p.x - f.x, p.y - f.y);
    if (d < PART.magnet || f.mag) {
      f.mag = true; f.vx = undefined;
      const k = Math.min(1, PART.pull * dt / Math.max(1, d));
      f.x += (p.x - f.x) * k; f.y += (p.y - f.y) * k;
    }
    if (d < 16) { f.t = 0; H.parts++; pickFx(); if (H.t - (H.partSnd || 0) > 0.05) { H.partSnd = H.t; tone('sine', 1500 + Math.min(H.parts, 40) * 15, 2200, 0.05, 0.04); } }
  }
  // お茶を拾う
  for (const f of H.fx) if (f.k === 'tea' && Math.hypot(f.x - p.x, f.y - p.y) < 26) { f.t = 0; p.hp = Math.min(p.maxhp, p.hp + 20); ohPop(p.x, p.y - 30, '+20', '#a8d8b8', 0.9, tr('お茶')); SFX.tea(); }
}
// フリックした瞬間に、すぐ当たるはずだった攻撃があるか（ジャスト回避の判定）
function justNear(p) {
  const T = DODGE.near;
  // 敵の弾：このまま進むと、T秒以内にレオに当たるか
  for (const s of H.shots) {
    if (s.from !== 'en') continue;
    const rx = p.x - s.x, ry = p.y - s.y, v2 = s.vx * s.vx + s.vy * s.vy;
    const tc = (rx * s.vx + ry * s.vy) / v2;   // いちばん近づくまでの時間
    if (tc < 0 || tc > T) continue;
    const mx = s.x + s.vx * tc - p.x, my = s.y + s.vy * tc - p.y;
    if (Math.hypot(mx, my) < s.r + OP.r + DODGE.nearR) return true;
  }
  for (const e of H.enemies) {
    if (e.spawnT > 0) continue;
    if (e.kind === 'boss') { if (bossJust(e, p, T)) return true; continue; }
    const d = Math.hypot(p.x - e.x, p.y - e.y), ad = Math.abs(angDiff(e.face, angTo(e, p)));
    // ドロイド：斬る直前で、レオが斬られる範囲（踏み込みを含む）にいる
    if (e.kind === 'droid' && e.st === 'windup' && e.t < T && droidHits(e, p.x, p.y, OP.r, 6)) return true;
    // ドローン：撃つ直前で、狙いがレオに向いている
    if (e.kind === 'drone' && e.st === 'charge' && e.t < T && d < 520 && ad < FOE.drone.spread + 0.15) return true;
  }
  return false;
}

// ---------- ラッシュ ----------
function rushK() {
  if (H.rush <= 0) return 1;
  return H.rush < RUSH.endT ? lerp(1, RUSH.slowK, H.rush / RUSH.endT) : RUSH.slowK;
}
// ジャスト回避：ラッシュが出せるならラッシュ。まだ冷えていないなら、無敵の回避だけ（残りの秒を小さく出す）
function rushTry() {
  if (!rushCooling()) { rushStart(); return; }
  const p = H.pl; SFX.just && SFX.just(); buzz(12);
  ohPop(p.x, p.y - 34, 'PERFECT', '#cfd8e6', 0.8, tr('ラッシュまで {0}秒', Math.ceil(H.rushNext - H.t)));
}
function rushStart() {
  const p = H.pl;
  H.rush = H.rushMax = RUSH.time + GEAR.rushT + RUSH.delay; H.rushWait = RUSH.delay; H.rushHits = 0; H.rushStep = 0; H.rushHome = null; H.slashA = null;
  H.fx.push({ k: 'still', x: p.x, y: p.y, t: RUSH.delay, life: RUSH.delay });   // 光の輪が、レオへ静かに縮んでいく（ため）
  if (GEAR.justHeal) { p.hp = Math.min(p.maxhp, p.hp + GEAR.justHeal); ohPop(p.x, p.y - 22, '+' + GEAR.justHeal, '#a8d8b8', 0.8); } H.tapCd = 0; p.inv = Math.max(p.inv, 0.4);
  ohPop(p.x, p.y - 40, 'STILLNESS', '#bfe9ff', 1.4, '', true);   // ためのあいだは、操作の文字を出さない（STRIKE / MARK で出す）
  cutFx();   // 空間が一瞬「プチュン」と断ち切られる（oh_fx.js）
  SFX.just(); SFX.rush(); buzz(25); H.shake = Math.max(H.shake, 4);
}
// 攻撃できる回数は、いま持っている武器のレア度で決まる（ブレード・レーザー銃それぞれ）
const rushCap = () => RUSH.cap + RUSH.capPer * Math.floor((H.pl.weapon === 'blade' ? GEAR.rushCapB : GEAR.rushCapG) || 0);
// タップ1回のダメージ：その敵が RUSH.taps 回で倒れる量（ラッシュの攻撃 tapK の装備で少し強くなる）
const rushTapDmg = e => e.maxhp / (RUSH.taps[e.kind] || 3) * 1.001 * GEAR.tapK;
const rushCooling = () => H.t < (H.rushNext || 0);
// ためが終わった瞬間：澄んだ音と小さな振動。ここからタップで攻撃できる
function rushReady() {
  const p = H.pl; H.rushWait = 0; GES.taps = 0;
  H.pops = H.pops.filter(q => q.text !== 'STILLNESS');
  H.fx.push({ k: 'ready', x: p.x, y: p.y, t: 0.3, life: 0.3 });
  tone('sine', 1760, 2640, 0.09, 0.12); tone('triangle', 880, 880, 0.18, 0.05); buzz(14);
}
// 上限に達したら、少しの余韻のあとでラッシュを終える
function rushCapCheck() { if (H.rushHits >= rushCap()) { H.rush = Math.min(H.rush, 0.18); GES.taps = 0; } }
function rushEnd() {
  const p = H.pl;
  H.rush = 0; H.rushNext = H.t + RUSH.cool; H.rushRdy = false;
  if (H.rushHome) {   // ボスを各方向から斬ったあとは、もとの位置へ戻る
    const o = H.rushHome; H.rushHome = null;
    for (let i = 0; i < 4; i++) H.fx.push({ k: 'ghost', x: lerp(p.x, o.x, i / 4), y: lerp(p.y, o.y, i / 4), t: 0.25, life: 0.25 });
    p.x = o.x; p.y = o.y;
  }
  H.pops = H.pops.filter(q => q.text !== 'STILLNESS');   // 上限で早く終わったとき、次の文字と重ならないように
  H.stats.chain = Math.max(H.stats.chain, H.rushHits);
  const marked = H.enemies.filter(e => e.marks > 0 && e.hp > 0);
  if (marked.length) laserRelease(p, marked);   // レーザー：刻んだ照準のすべてへ、一斉に（oh_fx.js）
  else if (H.rushHits > 0) ohPop(p.x, p.y - 40, 'CHAIN ' + H.rushHits, '#e8d9a8', 1.2, tr('{0} 連撃', H.rushHits));
  tone('sine', 1200, 300, 0.3, 0.12);
}
// タップ1回ぶんの攻撃。ブレードは近くの敵へ一瞬で踏み込んで斬る（すぐ当たる）。レーザーは照準を刻み、ラッシュの終わりに一斉に撃つ
function rushTap(p) {
  const W = WEAPON[p.weapon];
  const t = nearestFoe(p.x, p.y, p.weapon === 'blade' ? RUSH.warp : RUSH.laserReach);
  if (!t) { ohPop(p.x, p.y - 30, 'NO TARGET', '#9aa6bd', 0.5); H.tapCd = 0.25; return; }
  p.dodge = 0;   // 回避中でも、タップした瞬間に攻撃へ移る
  H.tapCd = RUSH.tapGap;
  if (p.weapon !== 'blade') { laserMark(p); rushCapCheck(); buzz(6); return; }
  H.rushHits++;
  if (t.kind === 'boss') { bossSlash(p, t); rushCapCheck(); buzz(8); return; }   // ボス：各方向から斬りつける（oh_fx.js）
  const a = angTo(p, t); p.face = a; p.lastAtk = H.t;
  if (p.weapon === 'blade') {
    const d = Math.hypot(t.x - p.x, t.y - p.y) - t.r - 18;
    if (d > 0) {
      for (let i = 0; i < 3; i++) H.fx.push({ k: 'ghost', x: p.x + Math.cos(a) * d * i / 3, y: p.y + Math.sin(a) * d * i / 3, t: 0.2, life: 0.2 });
      p.x += Math.cos(a) * d; p.y += Math.sin(a) * d; inArena(p, OP.r);
    }
    // ラッシュのコンボ：武器の段（弱・弱・強…）をなぞって斬る。強い段は範囲が広く、まとめて斬れる。1回の重さ（倒すのに要る回数）は同じ
    const C = comboOf('blade'), st = C[(H.rushStep || 0) % C.length]; H.rushStep = (H.rushStep || 0) + 1;
    const hv = st.mo !== 'l' && st.mo !== 't', arc = st.arc || W.arc, R = W.range * (st.range || 1) * (hv ? 1.15 : 1);
    const sa = a + (H.rushHits % 2 ? 0.5 : -0.5);   // 左右から交互に斬る
    p.swing = 0.12; p.swingFace = sa; p.swingAt = H.t; p.swingT = hv ? MOT.blade.rush * 1.5 : MOT.blade.rush; p.swingMo = st.mo; p.swingDir = H.rushHits % 2 ? 1 : -1; SFX.slash(hv ? 2 : H.rushHits % 2);
    H.fx.push({ k: 'slash', x: p.x, y: p.y, a: hv ? a : sa, t: hv ? 0.2 : 0.12, life: hv ? 0.2 : 0.12, arc, R, mo: st.mo, dir: p.swingDir });
    if (hv) { H.tapCd = RUSH.tapGap * RUSH.heavyGap; H.shake = Math.max(H.shake, 5); buzz(14); ohPop(p.x, p.y - 44, 'BREAK', '#bfe9ff', 0.6); }
    for (const e of H.enemies) {
      if (e.spawnT > 0) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) - e.r < R && Math.abs(angDiff(a, angTo(p, e))) < arc) hurtFoe(e, rushTapDmg(e), angTo(p, e), 'blade', true);
    }
  }
  rushCapCheck();
  buzz(6);
}

// ---------- 目が光る（攻撃の予告）と、その音 ----------
let eyeSndAt = 0;
function eyeOn(e, k = 1) {
  e.eyeF = FOE.eyeFlash * k;
  // 画面の近くの敵だけ鳴らす。同時に光っても、音は重ねすぎない
  const p = H.pl;
  if (H.t < eyeSndAt) eyeSndAt = -9;   // 新しい戦い（H.t が 0 に戻った）では、前の戦いの時刻を忘れる
  if (Math.hypot(e.x - p.x, e.y - p.y) < 520 && H.t - eyeSndAt > 0.09) { eyeSndAt = H.t; SFX.eye(H.rush > 0); }
  // まだラッシュを出したことがないあいだは、近くの敵の目が光ったときに、合図を教える（3回まで）
  if (!H.stats.justs && (H.tips || 0) < 3 && H.rush <= 0 && Math.hypot(e.x - p.x, e.y - p.y) < 320 && H.t - (H.tipAt || -9) > 5) {
    H.tips = (H.tips || 0) + 1; H.tipAt = H.t;
    ohPop(p.x, p.y - 50, 'GLINT', '#e8a0a8', 1.6, tr('当たる直前にフリック'));
  }
}
// びーん：金属の弦を弾いたような、ふるえる高い音
// 目が光る音：低く重い弦のうなり。下にもう1オクターブ低い音を敷き、ゆっくりふるえて消える
SFX.eye = function (slow) {
  if (!AC) return;
  const t = AC.currentTime, dur = slow ? 1.2 : 0.7, f = slow ? 82 : 110;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  const lfo = AC.createOscillator(), lg = AC.createGain();   // ふるえ（ゆっくり）
  lfo.frequency.value = slow ? 4 : 7; lg.gain.value = f * 0.02; lfo.connect(lg);
  const flt = AC.createBiquadFilter(); flt.type = 'lowpass'; flt.Q.value = 2.5;
  flt.frequency.setValueAtTime(1400, t); flt.frequency.exponentialRampToValueAtTime(380, t + dur);   // 金属の響きが沈んでいく
  for (const [type, m, v] of [['sawtooth', 1, 0.8], ['sawtooth', 1.008, 0.8], ['sine', 0.5, 1.4]]) {
    const o = AC.createOscillator(), og = AC.createGain(); o.type = type; og.gain.value = v;
    o.frequency.setValueAtTime(f * 0.85 * m, t); o.frequency.exponentialRampToValueAtTime(f * m, t + 0.06);
    lg.connect(o.frequency); o.connect(og); og.connect(flt); o.start(t); o.stop(t + dur + 0.02);
  }
  flt.connect(g); g.connect(master); lfo.start(t); lfo.stop(t + dur + 0.02);
};
// ドローンが撃つ音：「ビャン」。かなり低く、迫力のある音。
// はじく瞬間に明るいフィルターが一気に閉じ（ビャ）、低い音が急に沈んで、下で太く鳴る（ン）
SFX.droneShot = function () {
  if (!AC) return;
  const t = AC.currentTime, dur = 0.42;
  const g = AC.createGain(); g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.3, t + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  const flt = AC.createBiquadFilter(); flt.type = 'lowpass'; flt.Q.value = 7;
  flt.frequency.setValueAtTime(2600, t); flt.frequency.exponentialRampToValueAtTime(160, t + 0.2);
  for (const [type, f0, f1, v] of [['sawtooth', 190, 52, 0.7], ['square', 95, 38, 0.45], ['sine', 70, 34, 1.2]]) {
    const o = AC.createOscillator(), og = AC.createGain(); o.type = type; og.gain.value = v;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 0.22);
    o.connect(og); og.connect(flt); o.start(t); o.stop(t + dur + 0.02);
  }
  flt.connect(g); g.connect(master);
  noise(0.05, 0.25, 900, 1.2);   // はじく瞬間の手ざわり
};
// ラッシュに入る音：低く沈む音
SFX.rush = function () { tone('sine', 400, 80, 0.6, 0.3); noise(0.5, 0.2, 600, 0.5); };

// 戻り値：'just' | 'none' | 'hit'
function hitPl(dmg, fromAng) {
  const p = H.pl;
  if (p.dead) return 'none';
  // ラッシュ中は、どんな攻撃も当たらない
  if (H.rush > 0) { if (H.t - (H.rushMissAt || -9) > 0.3) { H.rushMissAt = H.t; ohPop(p.x, p.y - 26, 'FORESEEN', '#bfe9ff', 0.6); } return 'none'; }
  if (p.inv > 0) {
    if (H.t - p.dodgeAt < DODGE.just + DODGE.time && !p.justDone) {
      p.justDone = true; H.stats.justs++; OEDEN.ev('just');
      rushTry();
    }
    return 'none';
  }
  p.hp -= dmg; p.inv = 0.6; H.stats.hits++;
  dmgPop(p.x, p.y, dmg, 'pl', false);
  p.x += Math.cos(fromAng) * 16; p.y += Math.sin(fromAng) * 16; inArena(p, OP.r);
  SFX.hurt(); buzz(50); H.shake = 9; H.flash = 0.35; ohSpark(p.x, p.y, 8, '#ff5a6a');
  if (p.hp <= 0) { p.hp = 0; p.dead = true; H.over = 'dead'; SFX.boom(); }
  return 'hit';
}

Object.assign(EN, {
  'ブレード': 'BLADE', 'レーザー銃': 'LASER', 'ブレード型': 'Blade user', 'レーザー型': 'Laser user', '回避型': 'Dodger',
  '近接警戒': 'MELEE GUARD', '射撃対策': 'ANTI-SHOT', '回避先予測': 'DODGE READ',
  '反撃し、距離をとる': 'counter and back off', '横に避け、障壁で弱める': 'sidestep, barrier', '避ける先を読んで撃つ': 'aim where you dodge',
  'エデン：解析完了 ― {0}': 'EDEN: analysis complete — {0}', 'エデン：解析不能': 'EDEN: cannot read you',
  '受け流し': 'DEFLECT', '障壁': 'BARRIER', '回避': 'EVADE', 'お茶 +20': 'Tea +20', 'ジャスト回避！': 'Perfect dodge!', 'ラッシュ！ タップで連打': 'RUSH! Tap to strike', '{0} 連撃': '{0}-hit rush', '見切った': 'Read it', 'タップで連打': 'Tap to strike', '背後・隙・レーザーで崩せ': 'Break it: flank, punish, or switch to laser', '背後・隙・ブレードで崩せ': 'Break it: flank, punish, or switch to blade', '→ {0}': '→ {0}', 'タップで照準を刻む': 'Tap to mark targets', '終わりに一斉に撃つ': 'All fire at the end', '当たる直前にフリック': 'Flick just before it hits', 'お茶': 'Tea', '今だ': 'Now', '目が光った！ 当たる直前にフリック': 'Eyes flashed! Flick just before it hits', 'タップで連打！': 'Tap to strike!', 'ラッシュまで {0}秒': 'Rush in {0}s', '回避の準備中': 'Dodge recharging',
});
