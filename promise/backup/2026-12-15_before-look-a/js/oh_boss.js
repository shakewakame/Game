// 1章・市街地のボス：重装の警備メカ
// oh_game.js の後、描画のファイルより前に読む。ボスは H.enemies の中の kind: 'boss' として動く
//
// 攻撃は4つ。どれも、始まる前にかならず目が光る（eyeOn）
//   薙ぎ払い：近くにいると、腕の刃で大きく払う（赤い扇で予告）
//   弾幕　　：まわり全部へ、弾を輪のように撃つ（2回）
//   突進　　：狙いを定めて（赤い帯で予告）まっすぐ突っこむ。止まると、しばらく動けない（弱点。ダメージ1.6倍）
//   踏みつけ：体力が半分を切ってから。レオの足もとに赤い円が出て、少しあとに落ちてくる
// 体力が半分を切ると、装甲が外れて速くなり、ドロイドを呼ぶ
// エデンの解析にも合わせる：ブレード型→薙ぎ払いが増える、レーザー型→前面の障壁、回避型→突進と踏みつけが行き先を狙う

const BOSS = {
  name: '重装警備メカ',
  hp: 2400, r: 34, speed: 51, keep: 140,
  sweep: { reach: 125, arc: 1.25, windup: 0.75, dmg: 16 },
  ring: { charge: 0.8, n: 14, waves: 2, gap: 0.4, dmg: 7, speed: 230 },
  dash: { aim: 0.9, speed: 640, time: 0.8, dmg: 18, stun: 1.5 },
  stomp: { n: 3, delay: 1.0, r: 62, dmg: 14, gap: 0.28 },
  rest: [0.8, 1.4],    // 攻撃と攻撃のあいだ（秒）
  phase2: 0.5,         // 体力がこの割合を切ると第2段階
  fast2: 0.8,          // 第2段階の予告の長さ（ふつうの何倍か）
  stunK: 1.6,          // 動けないときに受けるダメージ（何倍か）
  shieldK: 0.2,         // EDEN がレーザー型と解析したとき、前から撃たれたときのダメージ（何倍か）
  parryK: 0.25,        // EDEN がブレード型と解析したとき、前から斬られたときのダメージ（何倍か）
  armorK: 0.65,        // 第1段階は装甲が厚い：ふだんのダメージ（何倍か）。動けないときと、装甲が外れたあとは、ふつうに通る
  minions: 3,          // 第2段階で呼ぶドロイドの最大の数
};

function bossNew(x, y) {
  return { kind: 'boss', x, y, hp: BOSS.hp, maxhp: BOSS.hp, r: BOSS.r, st: 'walk', t: 1.5, face: Math.PI / 2, spawnT: 0, hurt: 0,
    bob: 0, eyeF: 0, orbit: 1, sideCd: 0, phase: 1, waves: 0, stomps: [], hitDone: false, summonT: 0, walkT: 0 };
}
function bossOf() { return H.enemies.find(e => e.kind === 'boss'); }

// ボス戦の始め方（onehand.html の「ボスと戦う」から）
function bossStart() {
  H.mode = 'boss'; H.spawnT = 1e9;
  const p = H.pl, b = bossNew(p.x, p.y - 330);
  H.enemies.push(b);
  // ステージ名が消えかけたころに、警告（ゲームの時間で数えるので、読み込み中には鳴らない）
  FX_LATER.push({ t: 1.8, fn: () => { if (!bossOf() || H.bossDown > 0) return; ohPop(H.pl.x, H.pl.y - 60, 'WARNING', '#e07a86', 2.4, tr(BOSS.name), true); SFX.alarm(); setTimeout(() => SFX.alarm(), 350); } });
}

function bossK(e) { return e.phase === 2 ? BOSS.fast2 : 1; }   // 予告の長さ
// 回避型への対策：レオがこれから行く場所を読む
function bossLead(e, k) {
  const p = H.pl;
  if (!OEDEN.is('evade')) return { x: p.x, y: p.y };
  return { x: p.x + p.vx * k, y: p.y + p.vy * k };
}

function bossPick(e, dp) {
  const near = dp < BOSS.sweep.reach + 40;
  const w = {
    sweep: near ? (OEDEN.is('blade') ? 5 : 3) : 0,
    ring: near ? 1 : 2,
    dash: near ? 0.5 : (OEDEN.is('laser') ? 3.5 : 2),
    stomp: e.phase === 2 ? (near ? 1 : 2) : 0,
  };
  // 同じ攻撃を続けにくくする
  if (e.lastAtk && w[e.lastAtk]) w[e.lastAtk] *= 0.35;
  let sum = 0; for (const k in w) sum += w[k];
  let r = rnd() * sum;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'ring';
}

function updateBoss(e, dt) {
  const p = H.pl, D = BOSS;
  e.hurt = Math.max(0, e.hurt - dt); e.eyeF = Math.max(0, (e.eyeF || 0) - dt); e.bob += dt * 2;
  const dp = Math.hypot(p.x - e.x, p.y - e.y), ang = angTo(e, p), K = bossK(e);
  // 第2段階：装甲が外れる
  if (e.phase === 1 && e.hp < e.maxhp * D.phase2) {
    e.phase = 2; e.summonT = 0.5; H.shake = 12;
    ohPop(e.x, e.y - 90, 'ARMOR PURGE', '#e0a08a', 1.8, '', true); SFX.brk();
    ohSpark(e.x, e.y, 30, '#dfe4ee');
  }
  if (e.phase === 2 && !p.dead) {
    e.summonT -= dt;
    if (e.summonT <= 0) {
      e.summonT = 12;
      const n = H.enemies.filter(o => o.kind === 'droid').length;
      for (let i = 0; i < Math.min(2, D.minions - n); i++) {
        const a = rr(0, 6.28), F = FOE.droid;
        const m = { kind: 'droid', x: e.x + Math.cos(a) * 90, y: e.y + Math.sin(a) * 90, hp: F.hp, maxhp: F.hp, r: F.r, st: 'walk', t: 1, face: a, spawnT: 0.5, hurt: 0, orbit: 1, sideCd: 0, bob: rr(0, 6), eyeF: 0, burstN: 0, combo: 0 };
        inArena(m, m.r); H.enemies.push(m);
      }
    }
  }
  // 踏みつけの円
  for (const s of e.stomps) {
    s.t -= dt;
    if (s.t <= 0 && !s.done) {
      s.done = true; H.shake = Math.max(H.shake, 6); SFX.boom();
      H.fx.push({ k: 'ring', x: s.x, y: s.y, r: D.stomp.r + 10, t: 0.3, life: 0.3 }); ohSpark(s.x, s.y, 10, '#ffb08a');
      if (Math.hypot(p.x - s.x, p.y - s.y) < D.stomp.r + OP.r) hitPl(D.stomp.dmg, angTo(s, p));
    }
  }
  e.stomps = e.stomps.filter(s => s.t > -0.2);
  // 体にめりこまない
  if (dp < e.r + OP.r && dp > 0.1 && p.dodge <= 0) { const k = (e.r + OP.r - dp); p.x += (p.x - e.x) / dp * k; p.y += (p.y - e.y) / dp * k; inArena(p, OP.r); }
  if (p.dead) return;
  e.t -= dt;
  const sp = D.speed * (e.phase === 2 ? 1.3 : 1);

  switch (e.st) {
    case 'walk': {
      e.face = ang; e.walkT += dt;
      // ブレード型への対策：近づかれたら、少し下がる
      const want = OEDEN.is('blade') ? D.keep + 50 : D.keep;
      const s = dp > want + 20 ? 1 : dp < want - 40 ? -0.6 : 0;
      e.x += Math.cos(ang) * sp * s * dt; e.y += Math.sin(ang) * sp * s * dt; inArena(e, e.r);
      if (e.t <= 0) bossBegin(e, bossPick(e, dp), K);
      break;
    }
    case 'sweep':   // 構え
      if (e.t > 0.15) e.face = ang;
      if (e.t <= 0) {
        e.st = 'sweepHit'; e.t = 0.2;
        H.fx.push({ k: 'bossArc', x: e.x, y: e.y, a: e.face, t: 0.25, life: 0.25 });
        SFX.slash(2); H.shake = Math.max(H.shake, 5);
        if (dp < D.sweep.reach + OP.r && Math.abs(angDiff(e.face, ang)) < D.sweep.arc) hitPl(D.sweep.dmg, e.face);
      }
      break;
    case 'ring':
      if (e.t <= 0) {
        const off = e.waves % 2 ? Math.PI / D.ring.n : 0;
        for (let i = 0; i < D.ring.n; i++) {
          const a = off + i * Math.PI * 2 / D.ring.n;
          H.shots.push({ from: 'en', x: e.x + Math.cos(a) * 30, y: e.y + Math.sin(a) * 30, vx: Math.cos(a) * D.ring.speed, vy: Math.sin(a) * D.ring.speed, r: 8, t: 4, dmg: D.ring.dmg });
        }
        SFX.droneShot(); e.waves--;   // 敵の射撃音は「ビャン」にそろえる
        if (e.waves > 0) { e.t = D.ring.gap; }
        else bossRest(e);
      }
      break;
    case 'aim': {
      if (e.t > 0.2) { const L = bossLead(e, 0.5); e.face = Math.atan2(L.y - e.y, L.x - e.x); }
      if (e.t <= 0) { e.st = 'dash'; e.t = D.dash.time; e.hitDone = false; SFX.dash(); }
      break;
    }
    case 'dash': {
      const v = D.dash.speed * (e.phase === 2 ? 1.15 : 1);
      e.x += Math.cos(e.face) * v * dt; e.y += Math.sin(e.face) * v * dt;
      if (Math.random() < 0.6) H.fx.push({ k: 'ring', x: e.x, y: e.y, r: 20, t: 0.2, life: 0.2 });
      const ox = e.x, oy = e.y; inArena(e, e.r);
      const wall = ox !== e.x || oy !== e.y;
      if (!e.hitDone && Math.hypot(p.x - e.x, p.y - e.y) < e.r + OP.r + 4) { e.hitDone = true; hitPl(D.dash.dmg, e.face); }
      if (e.t <= 0 || wall) {
        e.st = 'stun'; e.t = D.dash.stun * (wall ? 1.3 : 1); H.shake = Math.max(H.shake, wall ? 10 : 5); SFX.brk();
        ohPop(e.x, e.y - 90, 'WEAK POINT', '#e8d9a8', 1.3, tr('今だ'));
      }
      break;
    }
    case 'stun':
      if (Math.random() < 0.15) ohSpark(e.x, e.y - 20, 2, '#ffd36b');
      if (e.t <= 0) bossRest(e);
      break;
    case 'stomp':
      if (e.t <= 0) {
        // 1つずつ、レオの足もと（回避型なら行き先）に落とす
        const L = bossLead(e, D.stomp.delay * 0.6);
        e.stomps.push({ x: L.x + rr(-12, 12), y: L.y + rr(-12, 12), t: D.stomp.delay * K, life: D.stomp.delay * K, done: false });
        SFX.charge(); e.waves--;
        if (e.waves > 0) e.t = D.stomp.gap; else bossRest(e, 0.6);
      }
      break;
    case 'sweepHit':
      if (e.t <= 0) bossRest(e);
      break;
  }
}
function bossBegin(e, kind, K) {
  const D = BOSS;
  e.lastAtk = kind;
  if (kind === 'sweep') { e.st = 'sweep'; e.t = D.sweep.windup * K; }
  else if (kind === 'ring') { e.st = 'ring'; e.t = D.ring.charge * K; e.waves = D.ring.waves + (e.phase === 2 ? 1 : 0); }
  else if (kind === 'dash') { e.st = 'aim'; e.t = D.dash.aim * K; }
  else { e.st = 'stomp'; e.t = 0.35; e.waves = D.stomp.n; }
  eyeOn(e);
}
function bossRest(e, extra = 0) { e.st = 'walk'; e.t = rr(...BOSS.rest) * (e.phase === 2 ? 0.75 : 1) + extra; }

// ボスへのダメージの倍率と、出す文字（hurtFoe から呼ぶ）
function bossDmgK(e, ang, weapon, rush = false) {
  if (e.st === 'stun') return [BOSS.stunK, tr('弱点！')];
  const front = Math.abs(angDiff(e.face, ang + Math.PI)) < 1.1;
  if (!rush && front && OEDEN.is(weapon)) { edenHint(); e.guardT = 0.35; return [(weapon === 'laser' ? BOSS.shieldK : BOSS.parryK) * (e.phase === 1 ? BOSS.armorK : 1), tr(weapon === 'laser' ? '障壁' : '受け流し')]; }
  return e.phase === 1 ? [BOSS.armorK, null] : [1, null];
}
// たおしたとき
function bossDown(e) {
  H.bossDown = 1.8; H.shake = 16; SFX.boom(); setTimeout(() => SFX.boom(), 250);
  H.bossDown = 2.4;   // 大きく砕ける演出を見届けてから結果へ
  killFx(e, true);    // 光が三度ふくらみ、白銀の破片と光の筋に砕ける（oh_fx.js）
  for (const o of H.enemies) if (o !== e && o.hp > 0) { o.hp = 0; killFx(o); }
  FX_LATER.push({ t: 0.9, fn: () => ohPop(e.x, e.y - 80, 'SILENCED', '#ecebe8', 2.0, tr(BOSS.name), true) });
  dropParts(e.x, e.y, PART.drop.boss);
}

// ジャスト回避の判定（justNear から呼ぶ）：すぐ当たるはずだったボスの攻撃があるか
function bossJust(e, p, T) {
  const d = Math.hypot(p.x - e.x, p.y - e.y), ad = Math.abs(angDiff(e.face, angTo(e, p)));
  if (e.st === 'sweep' && e.t < T && d < BOSS.sweep.reach + OP.r + 10 && ad < BOSS.sweep.arc + 0.1) return true;
  if ((e.st === 'aim' && e.t < T) || e.st === 'dash') {
    // 突進の通り道（帯）の上にいて、T秒以内に届く
    const fx = Math.cos(e.face), fy = Math.sin(e.face), rx = p.x - e.x, ry = p.y - e.y;
    const along = rx * fx + ry * fy, side = Math.abs(-rx * fy + ry * fx);
    const reach = BOSS.dash.speed * (T - (e.st === 'aim' ? e.t : 0));
    if (along > 0 && along < reach + e.r && side < e.r + OP.r + 10) return true;
  }
  for (const s of e.stomps) if (!s.done && s.t < T && Math.hypot(p.x - s.x, p.y - s.y) < BOSS.stomp.r + OP.r + 6) return true;
  return false;
}

Object.assign(EN, {
  '重装警備メカ': 'Heavy Guard Mech', '警告：{0}': 'WARNING: {0}', '装甲パージ！': 'Armor purge!', '今だ！ 弱点': 'Now! It is open',
  '弱点！': 'WEAK!', '撃破！': 'Destroyed!',
});
