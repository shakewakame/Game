// アプリの外側：セーブ、装備、ガチャ、ステージ、報酬
// 戦いの中身（oh_game.js）とは、GEAR（装備の効果）と H の設定だけでつながる

// ---------- 装備の一覧 ----------
// slot：blade 光刃 / gun レーザー銃 / coat 外套 / charm お守り
// fx：効果（GEAR の名前 → 値）。レベルが1上がるごとに、効果が 15% 増える（最大 Lv5）
const RARITY = {
  N: { col: '#aeb8c8', rate: 55, name: 'N' },
  R: { col: '#5fb8ff', rate: 30, name: 'R' },
  SR: { col: '#c38bff', rate: 12, name: 'SR' },
  SSR: { col: '#ffc94a', rate: 3, name: 'SSR' },
};
const SLOTS = { blade: '光刃', gun: 'レーザー銃', coat: '外套', charm: 'お守り' };
const ITEMS = [
  // 光刃（ブレードの攻撃力）
  { id: 'b0', slot: 'blade', r: 'N', name: '支給品の光刃警棒', fx: {}, start: true, text: '警察の支給品。手になじんでいる' },
  { id: 'b1', slot: 'blade', r: 'N', name: '青光の警棒', fx: { bladeK: 0.08 } },
  { id: 'b2', slot: 'blade', r: 'R', name: '白銀の警棒', fx: { bladeK: 0.15 } },
  { id: 'b3', slot: 'blade', r: 'SR', name: '双光刃', fx: { bladeK: 0.25 } },
  { id: 'b4', slot: 'blade', r: 'SSR', name: '約束の光刃', fx: { bladeK: 0.4, rushT: 0.5 }, text: '光の刃が、かすかに温かい' },
  // レーザー銃（レーザーの攻撃力）
  { id: 'g0', slot: 'gun', r: 'N', name: '支給品のレーザー銃', fx: {}, start: true },
  { id: 'g1', slot: 'gun', r: 'N', name: '速射レーザー', fx: { laserK: 0.08 } },
  { id: 'g2', slot: 'gun', r: 'R', name: '収束レーザー', fx: { laserK: 0.15 } },
  { id: 'g3', slot: 'gun', r: 'SR', name: '拡散レーザー', fx: { laserK: 0.25 } },
  { id: 'g4', slot: 'gun', r: 'SSR', name: '蒼星の銃', fx: { laserK: 0.4, tapK: 0.15 } },
  // 外套（体力）
  { id: 'c0', slot: 'coat', r: 'N', name: '支給品の外套', fx: {}, start: true },
  { id: 'c1', slot: 'coat', r: 'N', name: '防刃の外套', fx: { hp: 10 } },
  { id: 'c2', slot: 'coat', r: 'R', name: '警備隊長の外套', fx: { hp: 20 } },
  { id: 'c3', slot: 'coat', r: 'SR', name: '夜明けの外套', fx: { hp: 35 } },
  { id: 'c4', slot: 'coat', r: 'SSR', name: '金縁の正装', fx: { hp: 55, dodgeK: -0.08 } },
  // お守り（特別な効果）
  { id: 'm1', slot: 'charm', r: 'N', name: '古いお守り', fx: { dodgeK: -0.05 } },
  { id: 'm2', slot: 'charm', r: 'R', name: 'リコの鈴', fx: { rushT: 0.4 }, text: 'ちりん、と小さく鳴る' },
  { id: 'm3', slot: 'charm', r: 'R', name: '白い花のしおり', fx: { justHeal: 3 } },
  { id: 'm4', slot: 'charm', r: 'SR', name: '署のバッジ', fx: { dodgeK: -0.15 } },
  { id: 'm5', slot: 'charm', r: 'SSR', name: '銀色のペン', fx: { rushT: 1.0, tapK: 0.2 }, text: '誰かの名前が刻まれている' },
];
const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const FX_NAME = {
  bladeK: ['ブレードの攻撃', v => `+${Math.round(v * 100)}%`],
  laserK: ['レーザーの攻撃', v => `+${Math.round(v * 100)}%`],
  hp: ['体力', v => `+${Math.round(v)}`],
  rushT: ['ラッシュの時間', v => `+${v.toFixed(1)}${tr('秒')}`],
  tapK: ['ラッシュの攻撃', v => `+${Math.round(v * 100)}%`],
  dodgeK: ['回避の準備時間', v => `${Math.round(v * 100)}%`],
  justHeal: ['ジャスト回避で回復', v => `+${Math.round(v)}`],
};
const MAX_LV = 5;
const fxAt = (v, lv) => v * (1 + 0.15 * (lv - 1));

// ---------- ステージ ----------
// 1章：市街地。kind：survive（時間まで生き残る）/ boss
const STAGES = [
  { id: '1-1', name: '大通り', kind: 'survive', time: 60, foeMax: 4, foeGap: 3.0, first: 50, again: 10 },
  { id: '1-2', name: '広場', kind: 'survive', time: 75, foeMax: 6, foeGap: 2.6, first: 50, again: 10 },
  { id: '1-3', name: '裏通り', kind: 'survive', time: 90, foeMax: 8, foeGap: 2.2, first: 60, again: 12 },
  { id: '1-4', name: '交差点', kind: 'survive', time: 90, foeMax: 10, foeGap: 1.8, first: 60, again: 12 },
  { id: '1-5', name: '重装警備メカ', kind: 'boss', first: 150, again: 30 },
  { id: '1-6', name: '警察署・入口', soon: true },
  { id: '1-7', name: '警察署・ロビー', soon: true },
  { id: '1-8', name: '警察署・記録室', soon: true },
  { id: '1-9', name: '警察署・屋上', soon: true },
  { id: '1-10', name: 'リコ', soon: true, boss: true },
];
// サバイバーモード：3分間。倒した数と、生き残ったかで報酬
const SURVIVOR = { time: 180, perKills: 5, clear: 40, max: 120 };

// ---------- ガチャ（整備室で装備を組み立てる） ----------
// parts：パーツいくつで1回組み立てるか。10回は、SR以上が1つ確定
const GACHA = { cost: 100, cost10: 900, parts: 30 };

// ---------- セーブ ----------
const SAVE_KEY = 'promise.save';
const SAVE_NEW = () => ({
  v: 1, name: 'しゃけ', exp: 0, cr: 1000, dia: 300, parts: 0, inv: { b0: { lv: 1 }, g0: { lv: 1 }, c0: { lv: 1 } }, eq: { blade: 'b0', gun: 'g0', coat: 'c0', charm: null },
  cleared: {}, best: { survive: 0 }, gacha: { freeDay: '', adDay: '' },
  opt: { vol: 0.5, vib: 1 },
});
let SAVE;
try { SAVE = Object.assign(SAVE_NEW(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { SAVE = SAVE_NEW(); }
function saveGame() { try { localStorage.setItem(SAVE_KEY, JSON.stringify(SAVE)); } catch (e) { } }
function resetGame() { SAVE = SAVE_NEW(); saveGame(); }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };

// 振動のON/OFF（core.js の buzz を包む）
const buzzRaw = buzz;
buzz = ms => { if (SAVE.opt.vib) buzzRaw(ms); };
// 音量
function applyVolume() { if (master) master.gain.value = SAVE.opt.vol; }

// ---------- 装備の効果 ----------
function gearStats() {
  const g = { hp: 0, bladeK: 1, laserK: 1, rushT: 0, tapK: 1, dodgeK: 1, justHeal: 0 };
  for (const slot in SAVE.eq) {
    const id = SAVE.eq[slot]; if (!id || !SAVE.inv[id]) continue;
    const it = ITEM[id], lv = SAVE.inv[id].lv;
    for (const k in it.fx) g[k] += fxAt(it.fx[k], lv);
  }
  return g;
}
function gearApply() { Object.assign(GEAR, gearStats()); }
function equip(id) { const it = ITEM[id]; SAVE.eq[it.slot] = id; saveGame(); }
function unequip(slot) { if (slot === 'charm') { SAVE.eq.charm = null; saveGame(); } }

// ---------- ガチャ ----------
function rollRarity(minSR) {
  const keys = minSR ? ['SR', 'SSR'] : Object.keys(RARITY);
  const sum = keys.reduce((a, k) => a + RARITY[k].rate, 0);
  let r = Math.random() * sum;
  for (const k of keys) { r -= RARITY[k].rate; if (r <= 0) return k; }
  return keys[0];
}
function rollItem(minSR) {
  const r = rollRarity(minSR), pool = ITEMS.filter(i => i.r === r && !i.start);
  return pool[Math.floor(Math.random() * pool.length)];
}
// 1つ手に入れる。持っていればレベルが上がり、最大ならダイヤに変わる
function gain(it) {
  const own = SAVE.inv[it.id];
  if (!own) { SAVE.inv[it.id] = { lv: 1, got: Date.now() }; return { it, kind: 'new' }; }
  if (own.lv < MAX_LV) { own.lv++; return { it, kind: 'lv', lv: own.lv }; }
  const d = { N: 10, R: 20, SR: 50, SSR: 150 }[it.r]; SAVE.dia += d;
  return { it, kind: 'dia', dia: d };
}
// how：'free' | 'ad' | 'dia' | 'dia10'。引けないときは null
function pull(how) {
  const G = SAVE.gacha, t = today();
  if (how === 'free') { if (G.freeDay === t) return null; G.freeDay = t; }
  else if (how === 'ad') { if (G.freeDay !== t || G.adDay === t) return null; G.adDay = t; }
  else if (how === 'dia') { if (SAVE.dia < GACHA.cost) return null; SAVE.dia -= GACHA.cost; }
  else if (how === 'dia10') { if (SAVE.dia < GACHA.cost10) return null; SAVE.dia -= GACHA.cost10; }
  else if (how === 'parts') { if (SAVE.parts < GACHA.parts) return null; SAVE.parts -= GACHA.parts; }
  else if (how === 'parts10') { if (SAVE.parts < GACHA.parts * 10) return null; SAVE.parts -= GACHA.parts * 10; }
  const n = how === 'dia10' || how === 'parts10' ? 10 : 1, items = [];
  for (let i = 0; i < n; i++) items.push(rollItem(false));
  if (n === 10 && !items.some(i => i.r === 'SR' || i.r === 'SSR')) items[9] = rollItem(true);
  const res = items.map(gain);
  saveGame();
  return res;
}
const canFree = () => SAVE.gacha.freeDay !== today();
const canAd = () => SAVE.gacha.freeDay === today() && SAVE.gacha.adDay !== today();

// ---------- 報酬 ----------
// 戦いが終わったときに呼ぶ。手に入れたダイヤと、その内訳を返す
function battleReward(run) {
  const out = { dia: 0, lines: [] };
  if (run.kind === 'stage') {
    const st = run.stage;
    if (H.over === 'clear') {
      const first = !SAVE.cleared[st.id];
      const d = first ? st.first : st.again;
      out.dia += d; out.lines.push([first ? tr('はじめてのクリア') : tr('クリア'), d]);
      SAVE.cleared[st.id] = true;
    }
  } else if (run.kind === 'survivor') {
    const k = Math.floor(H.stats.kills / SURVIVOR.perKills);
    if (k) { out.dia += k; out.lines.push([tr('撃破 {0}', H.stats.kills), k]); }
    if (H.over === 'clear') { out.dia += SURVIVOR.clear; out.lines.push([tr('3分間 生き残った'), SURVIVOR.clear]); }
    out.dia = Math.min(out.dia, SURVIVOR.max);
    SAVE.best.survive = Math.max(SAVE.best.survive || 0, Math.floor(Math.min(H.t, SURVIVOR.time)));
  }
  // パーツ：拾った分。クリアしたときは、落ちたままの分も回収する
  let parts = H.parts;
  if (H.over === 'clear') parts += H.fx.filter(f => f.k === 'part' && f.t > 0).length;
  if (parts) out.lines.push([tr('回収したパーツ'), parts, 'part']);
  out.parts = parts; SAVE.parts = (SAVE.parts || 0) + parts;
  const cr = H.stats.kills * CREDIT.perKill + (H.over === 'clear' ? CREDIT.clear : 0);
  if (cr) { SAVE.cr = (SAVE.cr || 0) + cr; out.lines.push([tr('クレジット'), cr, 'cr']); }
  const xp = H.stats.kills * XP.perKill + (H.over === 'clear' ? XP.clear : 0);
  if (xp) { const lv0 = playerLv().lv; SAVE.exp = (SAVE.exp || 0) + xp; out.lines.push([tr('経験値'), xp, 'xp']); const lv1 = playerLv().lv; if (lv1 > lv0) out.lines.push([tr('プレイヤーレベル'), `Lv${lv1}`, 'lv']); }
  SAVE.dia += out.dia; saveGame();
  return out;
}
// クレジット：ゲーム内通貨。装備の強化に使う予定。倒した数とクリアで手に入る
const CREDIT = { perKill: 5, clear: 100 };
// プレイヤーレベル：倒した数とクリアで経験値。次のレベルまで 40 + 20×今のレベル
const XP = { perKill: 1, clear: 20 };
function playerLv() {
  let lv = 1, x = SAVE.exp || 0;
  while (x >= 40 + 20 * lv) { x -= 40 + 20 * lv; lv++; }
  return { lv, cur: x, need: 40 + 20 * lv };
}
// メインクエストの次のステージ（まだクリアしていない、遊べる最初のステージ）
function nextStage() {
  const i = STAGES.findIndex(st => !st.soon && !SAVE.cleared[st.id]);
  return i < 0 ? null : { i, st: STAGES[i] };
}
const stageOpen = i => i === 0 || !!SAVE.cleared[STAGES[i - 1].id];

Object.assign(EN, {
  'クレジット': 'Credits', '経験値': 'EXP', 'プレイヤーレベル': 'Player level',
  '光刃': 'Blade', '外套': 'Coat', 'お守り': 'Charm', '秒': 's',
  '支給品の光刃警棒': 'Standard light baton', '青光の警棒': 'Bluelight baton', '白銀の警棒': 'Silver baton', '双光刃': 'Twin light blade', '約束の光刃': 'Blade of the Promise',
  '支給品のレーザー銃': 'Standard laser gun', '速射レーザー': 'Rapid laser', '収束レーザー': 'Focused laser', '拡散レーザー': 'Spread laser', '蒼星の銃': 'Bluestar gun',
  '支給品の外套': 'Standard coat', '防刃の外套': 'Cut-proof coat', '警備隊長の外套': "Captain's coat", '夜明けの外套': 'Dawn coat', '金縁の正装': 'Gold-trim uniform',
  '古いお守り': 'Old charm', 'リコの鈴': "Riko's bell", '白い花のしおり': 'White flower bookmark', '署のバッジ': 'Station badge', '銀色のペン': 'Silver pen',
  '警察の支給品。手になじんでいる': 'Police issue. It fits his hand.', '光の刃が、かすかに温かい': 'The light blade feels faintly warm.',
  'ちりん、と小さく鳴る': 'It rings softly.', '誰かの名前が刻まれている': "Someone's name is engraved on it.",
  'ブレードの攻撃': 'Blade damage', 'レーザーの攻撃': 'Laser damage', '体力': 'HP', 'ラッシュの時間': 'Rush time', 'ラッシュの攻撃': 'Rush damage',
  '回避の準備時間': 'Dodge recharge', 'ジャスト回避で回復': 'Heal on perfect dodge',
  '大通り': 'Main street', '広場': 'Plaza', '裏通り': 'Back alley', '交差点': 'Crossing',
  '警察署・入口': 'Station entrance', '警察署・ロビー': 'Station lobby', '警察署・記録室': 'Records room', '警察署・屋上': 'Station roof', 'リコ': 'Riko',
  'はじめてのクリア': 'First clear', '回収したパーツ': 'Parts salvaged', 'クリア': 'Clear', '3分間 生き残った': 'Survived 3 minutes',
});
