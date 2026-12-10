// ゲームの中身：プレイヤー・リコ・敵・弾・ステージ進行
'use strict';

// ---------- 調整用の数値（ここをいじれば手ごたえが変わる） ----------
const P = {
  speed: 190, hp: 100,
  laserEvery: 0.24, laserRange: 300, laserDmg: 1.5, laserPost: 1.5,
  parryWin: 0.20, comboKeep: 0.32, comboCool: 0.35,
  dashTime: 0.20, dashSpeed: 540, dashCool: 0.45, dashInv: 0.24, justWin: 0.16,
  hurtInv: 0.7, slowTime: 1.1, slowScale: 0.3,
};
// BLADE の3段コンボ：1撃目は横なぎ、2撃目は切り返し、3撃目は踏みこんで回転斬り
const COMBO = [
  { time: 0.26, dmg: 6, post: 10, arc: 1.15, range: 78, lunge: 0, dir: 1 },
  { time: 0.26, dmg: 7, post: 12, arc: 1.15, range: 80, lunge: 0, dir: -1 },
  { time: 0.42, dmg: 13, post: 22, arc: Math.PI, range: 92, lunge: 70, dir: 1, spin: true },
];
const ENEMY = {
  drone: { hp: 30, post: 50, r: 16, speed: 95, keep: 220, shotDmg: 14, shotSpeed: 320, cool: [1.6, 2.6], charge: 0.7 },
  droid: { hp: 70, post: 70, r: 18, speed: 85, reach: 74, dmg: 20, heavyDmg: 30, windup: 0.55, heavyWind: 0.8, cool: [0.5, 1.1] },
};

// ---------- エデンの解析（eden.js を読みこんだページだけで動く。無ければ何もしない） ----------
const NO_EDEN = { keep: 1, speed: 1, lead: 0, burst: 0, heavy: 0, jitter: 0 };
const edenOn = () => typeof EDEN !== 'undefined' && EDEN.on;
const edenMod = () => edenOn() ? EDEN.mod : NO_EDEN;
function edenEv(k) { if (edenOn()) EDEN.ev(k); }
function edenBlocks(e, ang, kind) { return edenOn() && EDEN.blocks(e, ang, kind); }

// ---------- 状態 ----------
let G;   // 1回のプレイの状態
function newGame() {
  G = {
    t: 0, slow: 0, shake: 0, hitstop: 0, flash: 0,
    pl: { x: 120, y: 330, vx: 0, vy: 0, face: 0, hp: P.hp, slash: 0, slashMax: 0.26, slashCd: 0, step: 0, queued: false, chainT: 0, parried: false, slashHit: false,
          dash: 0, dashCd: 0, dashDx: 1, dashDy: 0, inv: 0, laserCd: 0, finisher: null, walk: 0, dead: 0 },
    riko: { x: 80, y: 350, face: 0, walk: 0, laserCd: 2, eye: 0, pour: 0, hop: 0 },
    enemies: [], shots: [], fx: [], pops: [],
    zone: -1, cleared: [], gates: [], check: 0, checkX: 120, checkY: 330,
    talk: [], talking: null, block: false, scene: null, flags: {}, done: false,
    stats: { parry: 0, reflect: 0, just: 0, finish: 0, deaths: 0 },
  };
}

// ---------- ステージ（市街地の大通り） ----------
const WORLD = { w: 3700, top: 150, bottom: 500 };
// 戦うエリア：入ると前後が封鎖され、全部倒すと開く
const ZONES = [
  { x0: 640, x1: 1260, waves: [[['drone', 1050, 260]]], intro: 'zoneA', outro: 'zoneAEnd' },
  { x0: 1380, x1: 2000, waves: [[['droid', 1800, 330]]], intro: 'zoneB', outro: 'zoneBEnd' },
  { x0: 2340, x1: 2980, waves: [[['droid', 2750, 280, 1], ['drone', 2850, 220], ['drone', 2800, 440]]], intro: 'zoneC', outro: 'zoneCEnd' },
  { x0: 3060, x1: 3640, waves: [[['droid', 3400, 260, 1], ['droid', 3450, 420, 1], ['drone', 3550, 330]],
                                [['drone', 3300, 200], ['drone', 3550, 460], ['droid', 3600, 300, 1]]], intro: 'zoneD', outro: 'zoneDEnd' },
];
const REST = { x: 2170, y: 210 };   // 休憩所（ベンチと自販機）

function spawn(kind, x, y, heavy, opt) {
  const d = ENEMY[kind];
  const e = { kind, x, y, hp: d.hp, maxhp: d.hp, post: 0, maxpost: d.post, postIdle: 0, r: d.r,
    st: 'idle', t: rr(0.6, 1.4), face: Math.PI, broken: 0, heavy: !!heavy, atk: null, hurt: 0, walk: rr(0, 6),
    spawnT: 0.6, bob: rr(0, 6), ...(opt || {}) };   // opt：{ guard: 1 } など、ステージごとの特別な敵
  G.enemies.push(e);
  fxRing(x, y, '#ff3b4e', 40);
}

// ---------- 会話 ----------
// who: 'leo' | 'riko' | 'noah' | 'sys'
function say(lines, block = false) {
  for (const l of lines) G.talk.push({ ...l, block });
}
function updateTalk(dt) {
  if (!G.talking && G.talk.length) {
    G.talking = { ...G.talk.shift(), shown: 0, hold: 0 };
    G.talking.text = tr(G.talking.text);
  }
  const k = G.talking;
  G.block = !!(k && k.block);
  if (!k) return;
  const before = Math.floor(k.shown);
  k.shown = Math.min(k.text.length, k.shown + dt * (LANG === 'en' ? 48 : 26));
  if (Math.floor(k.shown) > before && Math.floor(k.shown) % 2 === 0) (k.who === 'riko' ? SFX.rikoTalk : SFX.talk)();
  if (k.shown >= k.text.length) k.hold += dt;
  const need = k.block ? 99 : 1.6 + k.text.length * (LANG === 'en' ? 0.025 : 0.05);
  if (k.hold > need) nextTalk();
}
function nextTalk() {
  const k = G.talking; if (!k) return;
  if (k.shown < k.text.length) { k.shown = k.text.length; return; }
  if (k.then) k.then();
  G.talking = null;
}
function talkTap() { if (G.talking) { nextTalk(); return true; } return false; }

// ---------- メインの更新 ----------
function update(rdt) {
  pollInput();
  if (G.hitstop > 0) { G.hitstop -= rdt; return; }
  G.t += rdt;
  updateTalk(rdt);
  if (G.block) { if (IN.ok || IN.blade) nextTalk(); }
  if (G.scene) G.scene(rdt);
  // スロー：プレイヤーはふつうの速さ、それ以外がゆっくり
  if (G.slow > 0) G.slow -= rdt;
  if (G.slow <= 0) G.slowK = 0;
  // 最初のうちは、攻撃が届く直前に時間をゆっくりにして「今！」を教える
  G.tutPrompt = Math.max(0, (G.tutPrompt || 0) - rdt);
  if (!G.block && !G.scene && (G.teach || 0) < 3 && !(tutSeen.parry && tutSeen.reflect)) {
    const th = threat();
    if (th && !th.heavy && th.t < 0.3 && th.t > 0.05 && G.slow <= 0) { G.slow = 1.2; G.slowK = 0.12; G.tutPrompt = 1.2; G.teach = (G.teach || 0) + 1; }
  }
  const wdt = rdt * (G.slow > 0 ? (G.slowK || P.slowScale) : 1);
  updatePlayer(G.block || G.scene ? 0 : rdt, wdt);
  updateRiko(rdt);
  if (!G.block && !G.scene) {
    for (const e of G.enemies) updateEnemy(e, wdt);
    updateShots(wdt);
  }
  G.enemies = G.enemies.filter(e => e.hp > 0);
  updateFx(rdt);
  updateZones();
  G.shake = Math.max(0, G.shake - rdt * 30);
  G.flash = Math.max(0, G.flash - rdt * 3);
}

// ---------- プレイヤー ----------
function nearestEnemy(x, y, maxd, filter) {
  let best = null, bd = maxd;
  for (const e of G.enemies) {
    if (e.spawnT > 0 || (filter && !filter(e))) continue;
    const d = Math.hypot(e.x - x, e.y - y) - e.r;
    if (d < bd) { bd = d; best = e; }
  }
  return best;
}
function updatePlayer(dt, wdt) {
  const p = G.pl;
  if (p.dead > 0) { p.dead += dt || 1 / 60; if (p.dead > 2.2) respawn(); return; }
  if (p.finisher) { updateFinisher(dt || 1 / 60); return; }
  p.inv = Math.max(0, p.inv - dt);
  p.slashCd = Math.max(0, p.slashCd - dt);
  p.chainT = Math.max(0, p.chainT - dt);
  p.dashCd = Math.max(0, p.dashCd - dt);
  if (!dt) { p.vx = p.vy = 0; return; }

  // とどめ・BLADE
  if (IN.blade) {
    const broken = nearestEnemy(p.x, p.y, 120, e => e.broken > 0 && !edenBlocks(e, angTo(p, e), 'finish'));
    if (broken) startFinisher(broken);
    else if (p.slash > 0) { if (p.step < 2 && p.slash < p.slashMax - 0.06) p.queued = true; }   // 振っている途中の入力は次の段へ
    else if (p.chainT > 0 && p.step < 2) startSlash(p.step + 1);
    else if (p.slashCd <= 0) startSlash(0);
  }
  if (IN.dash && p.dashCd <= 0 && p.slash <= 0) {
    let dx = IN.mx, dy = IN.my;
    if (!dx && !dy) { dx = Math.cos(p.face); dy = Math.sin(p.face); }
    const m = Math.hypot(dx, dy); p.dashDx = dx / m; p.dashDy = dy / m;
    p.dash = P.dashTime; p.dashCd = P.dashCool; p.dashStart = G.t; p.justDone = false;
    SFX.dash(); edenEv('dash');
    for (let i = 0; i < 6; i++) G.fx.push({ k: 'dust', x: p.x, y: p.y, vx: rr(-40, 40), vy: rr(-40, 40), t: 0.4, life: 0.4 });
  }

  let sp = P.speed;
  if (p.dash > 0) {
    p.dash -= dt;
    p.vx = p.dashDx * P.dashSpeed; p.vy = p.dashDy * P.dashSpeed;
    if (Math.random() < 0.6) G.fx.push({ k: 'ghost', x: p.x, y: p.y, face: p.face, t: 0.25, life: 0.25 });
  } else {
    if (p.slash > 0) sp *= 0.35;
    p.vx = IN.mx * sp; p.vy = IN.my * sp;
    if ((IN.mx || IN.my) && p.slash <= 0) p.face = Math.atan2(IN.my, IN.mx);
  }
  if (p.slash > 0) {
    const C = COMBO[p.step];
    p.slash -= dt;
    // 3撃目は前へ踏みこむ
    if (C.lunge && p.slash > p.slashMax - 0.14) { p.vx = Math.cos(p.face) * C.lunge / 0.14; p.vy = Math.sin(p.face) * C.lunge / 0.14; }
    // 振りの途中で当たり判定
    if (!p.slashHit && p.slash < p.slashMax - (C.spin ? 0.12 : 0.06)) {
      p.slashHit = true;
      for (const e of G.enemies) {
        if (e.spawnT > 0) continue;
        const d = dist(p, e) - e.r;
        if (d < C.range && Math.abs(angDiff(p.face, angTo(p, e))) < C.arc) {
          damage(e, C.dmg, C.post, angTo(p, e));
          if (C.spin) { G.hitstop = 0.08; G.shake = Math.max(G.shake, 9); move(e, Math.cos(p.face) * 24, Math.sin(p.face) * 24, e.r); }
          else { G.hitstop = 0.04; G.shake = Math.max(G.shake, 4); }
        }
      }
    }
    if (p.slash <= 0) {
      if (p.queued && p.step < 2) startSlash(p.step + 1);
      else if (p.step >= 2) { p.slashCd = P.comboCool; p.chainT = 0; }
      else p.chainT = P.comboKeep;
    }
  }
  if (Math.hypot(p.vx, p.vy) > 10) p.walk += dt * 12;
  move(p, p.vx * dt, p.vy * dt, 14);

  // 自動レーザー
  p.laserCd -= dt;
  if (p.laserCd <= 0) {
    const t = nearestEnemy(p.x, p.y, P.laserRange);
    if (t) {
      p.laserCd = P.laserEvery;
      const a = angTo(p, t) + rr(-0.04, 0.04);
      G.shots.push({ from: 'pl', x: p.x + Math.cos(a) * 14, y: p.y + Math.sin(a) * 14, vx: Math.cos(a) * 900, vy: Math.sin(a) * 900,
        r: 3, dmg: P.laserDmg, post: P.laserPost, t: 0.6, col: '#7fe8ff' });
      SFX.laser();
    } else p.laserCd = 0.1;
  }
}
function startSlash(i) {
  const p = G.pl, C = COMBO[i];
  p.step = i; p.slash = p.slashMax = C.time; p.queued = false; p.parried = false; p.slashHit = false; p.chainT = 0;
  const t = nearestEnemy(p.x, p.y, 140);
  if (t) p.face = angTo(p, t);
  else if (IN.mx || IN.my) p.face = Math.atan2(IN.my, IN.mx);
  if (C.spin) SFX.spin(); else SFX.slash(i);
  edenEv('slash');
}
function inParry() { const p = G.pl; return p.slash > 0 && p.slash > p.slashMax - P.parryWin; }
// いちばん早く届く攻撃までの秒数（はじくタイミングの目安を見せる）
function threat() {
  const p = G.pl; let best = null;
  for (const s of G.shots) if (s.from === 'en') {
    const dx = p.x - s.x, dy = p.y - s.y, sp = Math.hypot(s.vx, s.vy);
    const along = (dx * s.vx + dy * s.vy) / sp, perp = Math.abs(dx * s.vy - dy * s.vx) / sp;
    if (along > -4 && perp < 20) { const t = Math.max(0, along - 14) / sp; if (!best || t < best.t) best = { t, heavy: false }; }
  }
  for (const e of G.enemies) if (e.kind === 'droid' && e.st === 'windup' && dist(e, p) < ENEMY.droid.reach + 40) {
    if (!best || e.t < best.t) best = { t: e.t, heavy: e.atk === 'heavy' };
  }
  return best;
}
function parryFx(fromAng) {
  const p = G.pl;
  p.parried = true; G.stats.parry++; edenEv('parry');
  SFX.parry(); buzz(30);
  G.hitstop = 0.09; G.shake = 8; G.flash = 0.6;
  const ang = fromAng + Math.PI;
  fxSpark(p.x + Math.cos(ang) * 16, p.y + Math.sin(ang) * 16, 18, '#fff6c8');
  pop(p.x, p.y - 40, tr('パリィ！'), '#fff2a8', 1.2);
  G.tutPrompt = 0; G.slow = 0;
  tutorialHook('parry');
}
function inJust() { const p = G.pl; return p.dash > 0 && G.t - p.dashStart < P.justWin; }
function playerInvuln() { const p = G.pl; return p.inv > 0 || p.dash > 0 && G.t - p.dashStart < P.dashInv || p.finisher || p.dead; }

// 攻撃がプレイヤーに届いたとき。戻り値：'parry' | 'just' | 'hit' | 'none'
function attackPlayer(dmg, fromAng, parryable, src) {
  const p = G.pl;
  if (parryable && inParry()) {
    parryFx(fromAng);
    return 'parry';
  }
  if (inJust() && !p.justDone) {
    p.justDone = true; G.stats.just++; edenEv('just');
    G.slow = P.slowTime; SFX.just(); buzz(15);
    pop(p.x, p.y - 40, tr('ジャスト回避！'), '#9ff0ff', 1.2);
    tutorialHook('just');
    return 'just';
  }
  if (playerInvuln()) return 'none';
  p.hp -= dmg; p.inv = P.hurtInv; edenEv('hit');
  p.vx = 0; p.vy = 0; move(p, Math.cos(fromAng) * 26, Math.sin(fromAng) * 26, 14);
  SFX.hurt(); buzz(60); G.shake = 10; G.flash = 0.3;
  fxSpark(p.x, p.y - 10, 10, '#ff5a6a');
  if (parryable === false && src) tutorialHook('heavyHit');
  if (p.hp <= 0) die();
  else if (p.hp < P.hp * 0.35 && !G.flags.lowHpLine) {
    G.flags.lowHpLine = true;
    say([{ who: 'riko', text: 'レオさん、無理しないで…！休憩所でお茶にしましょう。' }]);
  }
  return 'hit';
}
function die() {
  const p = G.pl; p.hp = 0; p.dead = 0.01; G.stats.deaths++;
  SFX.boom();
  G.talk.length = 0; G.talking = null;
  say([{ who: 'riko', text: 'レオさん！しっかりしてください！' }]);
}
function respawn() {
  const p = G.pl;
  p.dead = 0; p.hp = P.hp; p.x = G.checkX; p.y = G.checkY; p.inv = 1.5; p.slash = p.dash = 0;
  G.riko.x = p.x - 40; G.riko.y = p.y + 20;
  G.shots = [];
  // 戦っていたエリアをやり直す
  if (G.zone >= 0 && !G.cleared[G.zone]) { G.enemies = []; G.gates = []; G.zone = -1; G.wave = 0; }
  G.slow = 0;
}

// ---------- とどめ ----------
function startFinisher(e) {
  const p = G.pl;
  p.finisher = { e, t: 0, sx: p.x, sy: p.y }; p.slash = 0; p.dash = 0;
  p.face = angTo(p, e); G.slow = 0;
  SFX.finish(); buzz(80);
  G.stats.finish++; edenEv('finish');
}
function updateFinisher(dt) {
  const p = G.pl, f = p.finisher, e = f.e;
  f.t += dt;
  const a = f.t / 0.18;
  if (a < 1) {
    p.x = lerp(f.sx, e.x - Math.cos(p.face) * 30, a); p.y = lerp(f.sy, e.y - Math.sin(p.face) * 30, a);
  } else if (!f.hit) {
    f.hit = true; G.hitstop = 0.18; G.shake = 16; G.flash = 1;
    fxSpark(e.x, e.y - 12, 40, '#ffe9a0');
    fxRing(e.x, e.y, '#ffffff', 90);
    pop(e.x, e.y - 50, tr('とどめ！'), '#ffd36b', 1.4);
  } else if (f.t > 0.55) {
    kill(e); p.finisher = null; p.inv = 0.4;
    tutorialHook('finish');
  }
}

// ---------- 敵 ----------
function damage(e, dmg, post, ang) {
  if (e.hp <= 0) return;
  if (edenBlocks(e, ang, 'hit')) return;   // 盾・解析ロックで防がれた
  if (e.broken > 0) dmg *= 1.5;
  e.hp -= dmg; e.hurt = 0.12;
  e.x += Math.cos(ang) * 4; e.y += Math.sin(ang) * 4;
  fxSpark(e.x, e.y - 12, 5, '#ffffff');
  SFX.hit();
  if (e.hp <= 0) { kill(e); return; }
  addPosture(e, post);
}
function addPosture(e, v) {
  if (e.broken > 0) return;
  e.post += v; e.postIdle = 0;
  if (e.post >= e.maxpost) {
    e.post = e.maxpost; e.broken = 3; e.atk = null; e.st = 'broken';
    SFX.brk(); G.shake = 8;
    pop(e.x, e.y - 50, tr('体勢くずし！'), '#ffb36b', 1.2);
    tutorialHook('break');
  }
}
function kill(e) {
  e.hp = 0; SFX.boom(); G.shake = Math.max(G.shake, 7);
  fxSpark(e.x, e.y - 10, 26, '#ff7a5a');
  fxRing(e.x, e.y, '#ff9a6a', 60);
  for (let i = 0; i < 6; i++) G.fx.push({ k: 'debris', x: e.x, y: e.y, z: 10, vx: rr(-120, 120), vy: rr(-80, 80), vz: rr(80, 220), t: 1.2, life: 1.2, rot: rr(0, 6) });
}

function updateEnemy(e, dt) {
  const p = G.pl, d = ENEMY[e.kind];
  e.bob += dt * 3; e.hurt = Math.max(0, e.hurt - dt);
  if (e.spawnT > 0) { e.spawnT -= dt; return; }
  // 体勢は、しばらく攻撃されないと回復する
  e.postIdle += dt;
  if (e.broken > 0) {
    e.broken -= dt;
    if (e.broken <= 0) { e.post = e.maxpost * 0.5; e.st = 'idle'; e.t = 0.6; }
    return;
  }
  if (e.postIdle > 1.6) e.post = Math.max(0, e.post - dt * 10);
  const dp = dist(e, p), ang = angTo(e, p);
  const M = edenMod();   // エデンの解析で変わる敵の構え
  if (p.dead) { e.st = 'idle'; }
  if (e.kind === 'drone') {
    if (e.st !== 'charge') e.face = ang;
    // 一定の距離をたもって、横に回りこむ
    const want = d.keep * M.keep - dp;
    let mx = -Math.cos(ang) * Math.sign(want) * (Math.abs(want) > 30 ? 1 : 0);
    let my = -Math.sin(ang) * Math.sign(want) * (Math.abs(want) > 30 ? 1 : 0);
    e.orbit = e.orbit || (rnd() < 0.5 ? 1 : -1);
    mx += -Math.sin(ang) * 0.5 * e.orbit; my += Math.cos(ang) * 0.5 * e.orbit;
    const sp = (e.st === 'charge' ? 0.2 : 1) * M.speed;
    move(e, mx * d.speed * sp * dt, my * d.speed * sp * dt, e.r);
    if (e.st === 'idle') {
      e.t -= dt;
      if (e.t <= 0 && dp < 420 && !p.dead) { e.st = 'charge'; e.t = d.charge; SFX.charge(); }
    } else if (e.st === 'charge') {
      e.t -= dt;
      if (e.t > 0.18) {   // 撃つ直前に狙いを固定（避けられるように）
        // 予測：プレイヤーの動きから、弾が届くころの位置を狙う
        if (M.lead) { const k = dp / d.shotSpeed * M.lead; e.face = Math.atan2(p.y + p.vy * k - e.y, p.x + p.vx * k - e.x); }
        else e.face = ang;
      }
      if (e.t <= 0) {
        // 攻撃寄り：すこし間をおいて2発目（はじくタイミングをずらす）
        if (M.burst && !e.second) { e.second = true; e.st = 'charge'; e.t = rr(0.3, 0.55); }
        else { e.second = false; e.st = 'idle'; e.t = rr(...d.cool); }
        G.shots.push({ from: 'en', owner: e, x: e.x + Math.cos(e.face) * 18, y: e.y + Math.sin(e.face) * 18,
          vx: Math.cos(e.face) * d.shotSpeed, vy: Math.sin(e.face) * d.shotSpeed, r: 8, dmg: d.shotDmg, t: 3, col: '#ff3b4e' });
        SFX.shot();
      }
    }
  } else if (e.kind === 'droid') {
    if (e.st === 'idle' || e.st === 'walk') {
      e.face = ang;
      e.t -= dt;
      if (dp > d.reach - 8) { move(e, Math.cos(ang) * d.speed * M.speed * dt, Math.sin(ang) * d.speed * M.speed * dt, e.r); e.walk += dt * 8 * M.speed; }
      if (e.t <= 0 && dp < d.reach + 30 && !p.dead) {
        const heavy = rnd() < (e.heavy ? 0.35 : 0) + M.heavy;
        e.st = 'windup'; e.atk = heavy ? 'heavy' : 'slash'; e.t = (heavy ? d.heavyWind : d.windup) + rr(0, M.jitter);
        if (heavy) { SFX.alarm(); tutorialHook('heavySeen'); } else SFX.charge();
      }
    } else if (e.st === 'windup') {
      e.t -= dt;
      if (e.t > 0.15) e.face = ang;
      if (e.t <= 0) {
        if (e.atk === 'slash') {
          e.st = 'strike'; e.t = 0.14; e.struck = false;
        } else {
          e.st = 'lunge'; e.t = 0.28; e.struck = false;
        }
      }
    } else if (e.st === 'strike') {
      e.t -= dt;
      if (!e.struck) {
        e.struck = true;
        fxArc(e, '#ff4b5a');
        if (dp < d.reach + 10 && Math.abs(angDiff(e.face, ang)) < 1.1) {
          const r = attackPlayer(d.dmg, e.face, true, e);
          if (r === 'parry') { addPosture(e, 34); e.st = 'stagger'; e.t = 0.6; move(e, -Math.cos(e.face) * 30, -Math.sin(e.face) * 30, e.r); return; }
        }
      }
      if (e.t <= 0) { e.st = 'recover'; e.t = 0.6; }
    } else if (e.st === 'lunge') {
      e.t -= dt;
      move(e, Math.cos(e.face) * 400 * dt, Math.sin(e.face) * 400 * dt, e.r);
      G.fx.push({ k: 'ghostE', x: e.x, y: e.y, t: 0.2, life: 0.2 });
      if (!e.struck && dist(e, p) < e.r + 18) {
        e.struck = true;
        attackPlayer(d.heavyDmg, e.face, false, e);   // 「危」は、はじけない
      }
      if (e.t <= 0) { e.st = 'recover'; e.t = 0.8; }
    } else if (e.st === 'stagger' || e.st === 'recover') {
      e.t -= dt;
      if (e.t <= 0) { e.st = 'walk'; e.t = rr(...d.cool); e.atk = null; }
    }
  }
}

// 弾
function updateShots(dt) {
  const p = G.pl;
  for (const s of G.shots) {
    s.x += s.vx * dt; s.y += s.vy * dt; s.t -= dt;
    if (s.y < WORLD.top - 20 || s.y > WORLD.bottom + 20) s.t = 0;
    if (s.from === 'en') {
      // 振っている光の刃に当たった弾は、はね返る（タイミングが少しずれても返せる）
      if (p.slash > 0 && !p.dead) {
        const C = COMBO[p.step], d = Math.hypot(s.x - p.x, s.y - p.y);
        if (d < C.range * 0.8 && Math.abs(angDiff(p.face, Math.atan2(s.y - p.y, s.x - p.x))) < C.arc + 0.3) { parryFx(Math.atan2(s.vy, s.vx)); reflectShot(s); continue; }
      }
      if (Math.hypot(s.x - p.x, s.y - p.y) < s.r + 12 && !p.dead) {
        const fromAng = Math.atan2(s.vy, s.vx);
        const r = attackPlayer(s.dmg, fromAng, true, null);
        if (r === 'parry') reflectShot(s);
        else if (r !== 'none' && r !== 'just') s.t = 0;
      }
    } else {
      for (const e of G.enemies) {
        if (e.hp <= 0 || e.spawnT > 0) continue;
        if (Math.hypot(s.x - e.x, s.y - (e.y)) < s.r + e.r) {
          if (s.from === 'ref') { damage(e, 14, 60, Math.atan2(s.vy, s.vx)); G.hitstop = 0.06; fxSpark(s.x, s.y, 16, '#fff2a8'); }
          else damage(e, s.dmg, s.post, Math.atan2(s.vy, s.vx));
          s.t = 0; break;
        }
      }
    }
  }
  G.shots = G.shots.filter(s => s.t > 0);
}

// 撃った敵へはね返す
function reflectShot(s) {
  const p = G.pl;
  const o = s.owner && s.owner.hp > 0 ? s.owner : nearestEnemy(p.x, p.y, 600);
  const a = o ? angTo(s, o) : Math.atan2(-s.vy, -s.vx);
  s.from = 'ref'; s.vx = Math.cos(a) * 650; s.vy = Math.sin(a) * 650; s.t = 1.5; s.col = '#fff2a8'; s.r = 9;
  G.stats.reflect++; edenEv('reflect');
  tutorialHook('reflect');
}
// 壁・柵・封鎖に当たらないよう動かす
function move(o, dx, dy, r) {
  o.x += dx; o.y += dy;
  if (WORLD.walk) { WORLD.walk(o, r); return; }   // 一枚絵の背景では、歩ける範囲を多角形で決める
  o.y = clamp(o.y, WORLD.top + r * 0.3, WORLD.bottom - r * 0.3);
  o.x = clamp(o.x, 20 + r, WORLD.w - 20 - r);
  for (const g of G.gates) {
    if (g.side < 0 && o.x - r < g.x) o.x = g.x + r;
    if (g.side > 0 && o.x + r > g.x) o.x = g.x - r;
  }
  // 休憩所のベンチ・自販機
  if (o.y < REST.y + 10 && Math.abs(o.x - REST.x) < 90) o.y = REST.y + 10;
}

// ---------- リコ ----------
function updateRiko(dt) {
  const r = G.riko, p = G.pl;
  if (r.pour > 0) { r.pour -= dt; return; }
  const bx = p.x - Math.cos(p.face) * 46, by = p.y - Math.sin(p.face) * 46 + 10;
  const d = Math.hypot(bx - r.x, by - r.y);
  if (d > 6) {
    const sp = Math.min(d * 4, d > 200 ? 600 : 230);
    r.x += (bx - r.x) / d * sp * dt; r.y += (by - r.y) / d * sp * dt;
    r.walk += dt * 14;
    if (d > 20) r.face = Math.atan2(by - r.y, bx - r.x);
  } else r.face = p.face;   // 止まったら、レオと同じ方を見る
  r.y = clamp(r.y, WORLD.top, WORLD.bottom);
  r.hop = Math.max(0, r.hop - dt * 4);
  // 援護レーザー（弱い）
  r.laserCd -= dt;
  if (r.laserCd <= 0 && !G.block && !G.scene) {
    const t = nearestEnemy(r.x, r.y, 260);
    if (t) {
      r.laserCd = 1.3; r.face = angTo(r, t);
      const a = angTo(r, t);
      G.shots.push({ from: 'pl', x: r.x, y: r.y - 8, vx: Math.cos(a) * 700, vy: Math.sin(a) * 700, r: 3, dmg: 1, post: 1, t: 0.6, col: '#8fd0ff' });
    } else r.laserCd = 0.3;
  }
  r.eye = Math.max(0, r.eye - dt);
}

// ---------- エリアの進行 ----------
function updateZones() {
  const p = G.pl;
  if (G.zone < 0) {
    for (let i = 0; i < ZONES.length; i++) {
      const z = ZONES[i];
      if (!G.cleared[i] && p.x > z.x0 + 90 && p.x < z.x1) {
        G.zone = i; G.wave = 0;
        G.gates = [{ x: z.x0, side: -1 }, { x: z.x1, side: 1 }];
        for (const s of z.waves[0]) spawn(...s);
        SFX.alarm();
        if (!G.seenIntro) G.seenIntro = {};
        if (!G.seenIntro[i]) { G.seenIntro[i] = true; STORY[z.intro] && STORY[z.intro](); }
        break;
      }
    }
  } else if (G.enemies.length === 0 && !G.pl.finisher) {
    const z = ZONES[G.zone];
    if (G.wave + 1 < z.waves.length) {
      G.wave++;
      for (const s of z.waves[G.wave]) spawn(...s);
      SFX.alarm();
      say([{ who: 'riko', text: 'まだ来ます！' }]);
    } else {
      G.cleared[G.zone] = true; G.gates = [];
      const i = G.zone; G.zone = -1;
      STORY[z.outro] && STORY[z.outro]();
    }
  }
  // 休憩所
  if (!G.flags.restDone && Math.abs(p.x - REST.x) < 70 && p.y < REST.y + 80) STORY.rest();
  if (G.flags.restDone && Math.abs(p.x - REST.x) < 70 && p.y < REST.y + 70 && p.hp < P.hp && !G.scene && IN.ok) STORY.rest2();
}

// ---------- チュートリアル（リコが教えてくれる） ----------
const tutSeen = {};
function tutorialHook(ev) {
  if (tutSeen[ev]) return;
  tutSeen[ev] = true;
  const L = {
    parry: [{ who: 'riko', text: 'お見事です！はじいた攻撃は、敵の体勢を崩します。' }],
    reflect: [{ who: 'riko', text: 'レーザーを撃ち返しました！撃った本人にお返しです。' }],
    just: [{ who: 'riko', text: 'ジャスト回避！当たる寸前に DASH すると、時間がゆっくりになります。' }],
    break: [{ who: 'riko', text: '今です、レオさん！体勢が崩れた敵には、BLADE でとどめを！' }],
    finish: [{ who: 'riko', text: 'さすがです！' }],
    heavySeen: [{ who: 'riko', text: '赤く光る「危」の攻撃は、はじけません！DASH でよけてください！' }],
    heavyHit: [],
  };
  // 説明は戦闘を止めて読ませる（ほめ言葉だけは止めない）
  if (L[ev] && L[ev].length) { G.talk = G.talk.filter(t => !t.tut); say(L[ev].map(l => ({ ...l, tut: true })), ev !== 'finish'); }
}

// ---------- 演出の部品 ----------
function fxSpark(x, y, n, col) {
  for (let i = 0; i < n; i++) {
    const a = rr(0, 6.28), s = rr(80, 380);
    G.fx.push({ k: 'spark', x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, t: rr(0.2, 0.45), life: 0.45, col });
  }
}
function fxRing(x, y, col, r) { G.fx.push({ k: 'ring', x, y, col, r, t: 0.4, life: 0.4 }); }
function fxArc(e, col) { G.fx.push({ k: 'arc', x: e.x, y: e.y, face: e.face, col, t: 0.18, life: 0.18 }); }
function pop(x, y, text, col, life = 1) { G.pops.push({ x, y, text, col, t: life, life }); }
function updateFx(dt) {
  for (const f of G.fx) {
    f.t -= dt;
    if (f.vx !== undefined) { f.x += f.vx * dt; f.y += f.vy * dt; f.vx *= 0.9; f.vy *= 0.9; }
    if (f.k === 'debris') { f.z += f.vz * dt; f.vz -= 600 * dt; if (f.z < 0) { f.z = 0; f.vz *= -0.3; } f.rot += dt * 8; f.vx *= 0.97; f.vy *= 0.97; }
  }
  G.fx = G.fx.filter(f => f.t > 0);
  for (const q of G.pops) { q.t -= dt; q.y -= dt * 30; }
  G.pops = G.pops.filter(q => q.t > 0);
}
