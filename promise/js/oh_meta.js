// アプリの外側：セーブ、装備、ガチャ、ステージ、報酬
// 戦いの中身（oh_game.js）とは、GEAR（装備の効果）と H の設定だけでつながる

// ---------- 装備の一覧 ----------
// slot：blade 光刃 / gun レーザー銃 / coat 外套 / charm お守り
// fx：効果（GEAR の名前 → 値）。レベルが1上がるごとに、効果が 5% 増える
// レベルはクレジットで強化して上げる。上限は最初 Lv10、同じ装備がもう一度出るたびに +5（最大 Lv30）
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
  { id: 'b2', slot: 'blade', r: 'R', name: '白銀の警棒', fx: { bladeK: 0.15, rushCap: 1 } },
  { id: 'b3', slot: 'blade', r: 'SR', name: '双光刃', fx: { bladeK: 0.25, rushCap: 2 } },
  { id: 'b4', slot: 'blade', r: 'SSR', name: '約束の光刃', fx: { bladeK: 0.4, rushT: 0.5, rushCap: 3 }, text: '光の刃が、かすかに温かい' },
  // レーザー銃（レーザーの攻撃力）
  { id: 'g0', slot: 'gun', r: 'N', name: '支給品のレーザー銃', fx: {}, start: true, text: '通常型：細い光を絶えまなく撃つ' },
  { id: 'g1', slot: 'gun', r: 'N', name: '高出力レーザー', fx: { laserK: 0.08 }, text: '高出力型：太く重い光。撃つのは遅いが、敵を押し返す' },
  { id: 'g2', slot: 'gun', r: 'R', name: '収束レーザー', fx: { laserK: 0.15, rushCap: 1 }, text: '貫通型：光が敵を突き抜け、後ろの敵にも当たる' },
  { id: 'g3', slot: 'gun', r: 'SR', name: '雷光レーザー', fx: { laserK: 0.25, rushCap: 2 }, text: '電撃型：当たると、近くの敵へ電撃が跳ぶ' },
  { id: 'g4', slot: 'gun', r: 'SSR', name: '蒼星の銃', fx: { laserK: 0.4, tapK: 0.15, rushCap: 3 }, text: 'チャージ型：撃ちながら光をためて、満ちると大きな星を放つ' },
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
  // 限定（lim）：限定合成のピックアップの間だけ出る。ほかの合成には入らない
  { id: 'x1', slot: 'blade', r: 'SSR', lim: true, name: '暁の光刃', fx: { bladeK: 0.45, rushT: 0.6, rushCap: 4 }, text: '夜明けの色をした刃。触れると、少しだけ冷たい' },
  { id: 'x2', slot: 'charm', r: 'SR', lim: true, name: '暁の徽章', fx: { dodgeK: -0.15, justHeal: 2 }, text: '配属の日にもらった徽章を、誰かが磨き直した' },
];
const ITEM = Object.fromEntries(ITEMS.map(i => [i.id, i]));
const FX_NAME = {
  bladeK: ['ブレードの攻撃', v => `+${Math.round(v * 100)}%`],
  laserK: ['レーザーの攻撃', v => `+${Math.round(v * 100)}%`],
  hp: ['体力', v => `+${Math.round(v)}`],
  rushT: ['ラッシュの時間', v => `+${v.toFixed(1)}${tr('秒')}`],
  tapK: ['ラッシュの攻撃', v => `+${Math.round(v * 100)}%`],
  rushCap: ['ラッシュの上限', v => `+${Math.floor(v) * RUSH.capPer}${tr('回')}`],   // 武器だけにつく。レベルで少し増える（小数は切り捨て）
  dodgeK: ['回避の準備時間', v => `${Math.round(v * 100)}%`],
  justHeal: ['ジャスト回避で回復', v => `+${(Math.round(v * 10) / 10)}`],
};
const LV = { cap0: 10, capStep: 5, capMax: 30, per: 0.05 };
const MAX_LV = LV.capMax;
const fxAt = (v, lv) => v * (1 + LV.per * (lv - 1));
// 強化に使うクレジット：レア度ごとの基本 × 今のレベル
const UPCOST = { N: 20, R: 30, SR: 45, SSR: 70 };
const capOf = id => (SAVE.inv[id] && SAVE.inv[id].cap) || LV.cap0;
const upCost = id => UPCOST[ITEM[id].r] * SAVE.inv[id].lv;
function canUp(id) { const o = SAVE.inv[id]; return o && o.lv < capOf(id) && (SAVE.cr || 0) >= upCost(id); }
function upgrade(id) {
  if (!canUp(id)) return false;
  SAVE.cr -= upCost(id); SAVE.inv[id].lv++; saveGame(); return true;
}

// ---------- ステージ ----------
// 1章：市街地。kind：survive（時間まで生き残る）/ boss
const STAGES = [
  // tele：敵の予兆の長さ（何倍か）。はじめの章は長く、だんだん今の長さ（1）へ
  { id: '1-1', name: '大通り', kind: 'survive', tele: 1.45, time: 90, foeMax: 4, foeGap: 3.0, first: 50, again: 10 },
  { id: '1-2', name: '広場', kind: 'survive', tele: 1.35, time: 120, foeMax: 6, foeGap: 2.6, first: 50, again: 10 },
  { id: '1-3', name: '裏通り', kind: 'survive', tele: 1.25, time: 150, foeMax: 8, foeGap: 2.2, first: 60, again: 12 },
  { id: '1-4', name: '交差点', kind: 'survive', tele: 1.15, time: 150, foeMax: 10, foeGap: 1.8, first: 60, again: 12 },
  { id: '1-5', name: '重装警備メカ', kind: 'boss', first: 150, again: 30 },
  { id: '1-6', name: '警察署・入口', soon: true },
  { id: '1-7', name: '警察署・ロビー', soon: true },
  { id: '1-8', name: '警察署・記録室', soon: true },
  { id: '1-9', name: '警察署・屋上', soon: true },
  { id: '1-10', name: 'リコ', soon: true, boss: true },
];
// サバイバーモード：1回5分。生き残ると、次は続きの時点（5:00、10:00…）から始まる（SAVE.survAt）。敵は通算の時間で増える
// ステージの time は最大3分（180）まで
const SURVIVOR = { time: 300, grow: 600, gapAll: 900, maxK: 2.5, perKills: 5, clear: 40, max: 120 };

// ---------- ガチャ（整備室で装備を組み立てる） ----------
// ---------- 合成（ガチャ）の種類 ----------
// lim 限定合成：装備パーツ。N は出ない。ピックアップ（期間中、限定合成でしか出ない装備が出やすい）つき
// pre 精密合成：装備パーツ。値段と確率は限定合成と同じ。N は出ない。ピックアップなし（限定の装備も出ない）
// nor 通常合成：クレジット。弱い装備が出やすい
// どれも1回合成は、1日1回無料 → 広告で1回無料 → そのあとは払って引く。無料と広告の回数はそれぞれ別に数える
// rates：レア度の確率（%）。guar：10回合成で1つ確定するレア度（以上）
// cost：払って1回・10回の値段。cur：'dia'＝装備パーツ / 'cr'＝クレジット
const GSET = {
  lim: { name: '限定合成', cur: 'dia', cost: [300, 2700], rates: { N: 0, R: 82, SR: 15, SSR: 3 }, guar: 'SR', day: ['freeDay', 'adDay'], ceil: 80 },
  pre: { name: '精密合成', cur: 'dia', cost: [300, 2700], rates: { N: 0, R: 82, SR: 15, SSR: 3 }, guar: 'SR', day: ['preFreeDay', 'preAdDay'], ceil: 80 },
  nor: { name: '通常合成', cur: 'cr', cost: [500, 4500], rates: { N: 80, R: 18, SR: 2, SSR: 0 }, guar: 'R', day: ['crFreeDay', 'crAdDay'], ceil: 50 },
};
// ピックアップ：そのレア度が出たとき、share の割合でこの装備になる（例：SSR 3% × 0.5 ＝ 1.5%）
// items には限定（lim: true）の装備を入れる
const PICKUP = { title: '暁の光刃', end: '2027-01-31T23:59', items: { SSR: 'x1', SR: 'x2' }, share: 0.5 };
GSET.lim.pick = PICKUP;
const RORDER = ['N', 'R', 'SR', 'SSR'];
// 天井：ceil 回目までに最高レア度が出なければ、ceil 回目で必ず出る。
// 限定合成は、ピックアップの最高レア度（暁の光刃）が出るまで数える（ほかの SSR では戻らない）。精密・通常は、最高レア度のどれかが出たら 0 に戻る
const topR = set => RORDER.slice().reverse().find(r => set.rates[r] > 0);
const ceilItem = set => { const r = topR(set), pk = pickOn(set) && set.pick.items[r]; return pk ? ITEM[pk] : null; };
const ceilLeft = kind => GSET[kind].ceil - ((SAVE.gacha.ceil || {})[kind] || 0);
function ceilHit(set, it) { const pk = ceilItem(set); return pk ? it.id === pk.id : it.r === topR(set); }

// ---------- セーブ ----------
const SAVE_KEY = 'promise.save';
const SAVE_NEW = () => ({
  v: 1, name: 'しゃけ', exp: 0, cr: 1000, dia: 300, parts: 0, inv: { b0: { lv: 1 }, g0: { lv: 1 }, c0: { lv: 1 } }, eq: { blade: 'b0', gun: 'g0', coat: 'c0', charm: null },
  cleared: {}, seen: {}, best: { survive: 0 }, gacha: { freeDay: '', adDay: '', crFreeDay: '', crAdDay: '' },
  opt: { vol: 0.5, vib: 1 },
});
let SAVE;
try { SAVE = Object.assign(SAVE_NEW(), JSON.parse(localStorage.getItem(SAVE_KEY) || '{}')); } catch (e) { SAVE = SAVE_NEW(); }
// 古いセーブ：拾ったパーツは装備パーツにまとめる。重複でLvが上がっていた分は、上限に入れる
if (SAVE.parts) { SAVE.dia += SAVE.parts * 3; SAVE.parts = 0; }
for (const o of Object.values(SAVE.inv)) if (!o.cap) o.cap = Math.min(LV.capMax, LV.cap0 + (o.lv - 1) * LV.capStep);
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
  const g = { hp: 0, bladeK: 1, laserK: 1, rushT: 0, tapK: 1, dodgeK: 1, justHeal: 0, rushCapB: 0, rushCapG: 0 };
  for (const slot in SAVE.eq) {
    const id = SAVE.eq[slot]; if (!id || !SAVE.inv[id]) continue;
    const it = ITEM[id], lv = SAVE.inv[id].lv;
    for (const k in it.fx) g[k === 'rushCap' ? (it.slot === 'blade' ? 'rushCapB' : 'rushCapG') : k] += fxAt(it.fx[k], lv);   // ラッシュの回数は武器ごと
  }
  return g;
}
function gearApply() { Object.assign(GEAR, gearStats()); }
function equip(id) { const it = ITEM[id]; SAVE.eq[it.slot] = id; saveGame(); }
function unequip(slot) { if (slot === 'charm') { SAVE.eq.charm = null; saveGame(); } }

// ---------- ガチャ ----------
const pickOn = set => set.pick && Date.now() <= new Date(set.pick.end).getTime();
// 装備1つずつの確率（提供割合の表にも使う）。[{ r, v, items: [{ it, p, pick }] }]
function rateTable(set) {
  return RORDER.filter(r => set.rates[r] > 0).map(r => {
    const pid = pickOn(set) && set.pick.items[r];
    const v = set.rates[r], pool = ITEMS.filter(i => i.r === r && !i.start && (!i.lim || i.id === pid));
    const items = pool.map(it => ({ it, pick: it.id === pid,
      p: !pid ? v / pool.length : it.id === pid ? v * set.pick.share : v * (1 - set.pick.share) / (pool.length - 1) }));
    return { r, v, items: items.sort((a, b) => b.pick - a.pick) };
  });
}
// minR：このレア度以上だけで引く（10回の確定に使う）
function rollFrom(set, minR) {
  const rows = rateTable(set).filter(x => !minR || RORDER.indexOf(x.r) >= RORDER.indexOf(minR));
  const all = rows.flatMap(x => x.items), sum = all.reduce((a, x) => a + x.p, 0);
  let k = Math.random() * sum;
  for (const x of all) { k -= x.p; if (k <= 0) return x.it; }
  return all[all.length - 1].it;
}
// 1つ手に入れる。持っていればレベルの上限が上がり、上限が最大なら装備パーツに変わる
function gain(it) {
  const own = SAVE.inv[it.id];
  if (!own) { SAVE.inv[it.id] = { lv: 1, cap: LV.cap0, got: Date.now() }; return { it, kind: 'new' }; }
  const cap = capOf(it.id);
  if (cap < LV.capMax) { own.cap = Math.min(LV.capMax, cap + LV.capStep); return { it, kind: 'cap', cap: own.cap }; }
  const d = { N: 10, R: 20, SR: 50, SSR: 150 }[it.r]; SAVE.dia += d;
  return { it, kind: 'dia', dia: d };
}
// kind：'lim' | 'pre' | 'nor'。how：'free' | 'ad' | 'one'（払って1回）| 'ten'（払って10回）。引けないときは null
const canFree = kind => SAVE.gacha[GSET[kind].day[0]] !== today();
const canAd = kind => !canFree(kind) && SAVE.gacha[GSET[kind].day[1]] !== today();
// 1回合成のボタンが今どの状態か：'free' → 'ad' → 'one'
const oneState = kind => canFree(kind) ? 'free' : canAd(kind) ? 'ad' : 'one';
function pull(kind, how) {
  const set = GSET[kind], G = SAVE.gacha, t = today(), cur = set.cur;
  if (how === 'free') { if (!canFree(kind)) return null; G[set.day[0]] = t; }
  else if (how === 'ad') { if (!canAd(kind)) return null; G[set.day[1]] = t; }
  else if (how === 'one' || how === 'ten') {
    const c = set.cost[how === 'ten' ? 1 : 0];
    if ((SAVE[cur] || 0) < c) return null; SAVE[cur] -= c;
  } else return null;
  const n = how === 'ten' ? 10 : 1, items = [];
  const C = G.ceil = G.ceil || {};
  for (let i = 0; i < n; i++) {
    C[kind] = (C[kind] || 0) + 1;
    let it = rollFrom(set);
    if (C[kind] >= set.ceil && !ceilHit(set, it)) it = ceilItem(set) || rollFrom(set, topR(set));   // 天井
    if (ceilHit(set, it)) C[kind] = 0;
    items.push(it);
  }
  const gi = RORDER.indexOf(set.guar);
  if (n === 10 && !items.some(it => RORDER.indexOf(it.r) >= gi)) { items[9] = rollFrom(set, set.guar); if (ceilHit(set, items[9])) C[kind] = 0; }
  const res = items.map(gain);
  saveGame();
  return res;
}

// ---------- 報酬 ----------
// 戦いが終わったときに呼ぶ。手に入れた装備パーツ（dia）と、その内訳を返す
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
    if (H.over === 'clear') { out.dia += SURVIVOR.clear; out.lines.push([tr('5分間 生き残った'), SURVIVOR.clear]); }
    out.dia = Math.min(out.dia, SURVIVOR.max);
    const t0 = H.t0 || 0;
    SAVE.best.survive = Math.max(SAVE.best.survive || 0, Math.floor(t0 + Math.min(H.t, SURVIVOR.time)));
    if (H.over === 'clear') SAVE.survAt = t0 + SURVIVOR.time;   // 次は、ここから
  }
  // 拾ったパーツ：1つが装備パーツ PART.value 個。クリアしたときは、落ちたままの分も回収する
  let parts = H.parts;
  if (H.over === 'clear') parts += H.fx.filter(f => f.k === 'part' && f.t > 0).length;
  if (parts) { out.dia += parts * PART.value; out.lines.push([tr('回収したパーツ'), parts * PART.value]); }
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
  '支給品のレーザー銃': 'Standard laser gun', '高出力レーザー': 'High-power laser', '収束レーザー': 'Focused laser', '雷光レーザー': 'Thunder laser',
  '通常型：細い光を絶えまなく撃つ': 'Standard: a steady stream of thin light', '高出力型：太く重い光。撃つのは遅いが、敵を押し返す': 'High-power: thick, heavy bolts. Slower, but they push enemies back',
  '貫通型：光が敵を突き抜け、後ろの敵にも当たる': 'Piercing: shots go through and hit enemies behind', '電撃型：当たると、近くの敵へ電撃が跳ぶ': 'Shock: hits arc to nearby enemies',
  'チャージ型：撃ちながら光をためて、満ちると大きな星を放つ': 'Charge: builds light as you fire, then releases a great star', '蒼星の銃': 'Bluestar gun',
  '支給品の外套': 'Standard coat', '防刃の外套': 'Cut-proof coat', '警備隊長の外套': "Captain's coat", '夜明けの外套': 'Dawn coat', '金縁の正装': 'Gold-trim uniform',
  '古いお守り': 'Old charm', 'リコの鈴': "Riko's bell", '白い花のしおり': 'White flower bookmark', '署のバッジ': 'Station badge', '銀色のペン': 'Silver pen',
  '警察の支給品。手になじんでいる': 'Police issue. It fits his hand.', '光の刃が、かすかに温かい': 'The light blade feels faintly warm.',
  'ちりん、と小さく鳴る': 'It rings softly.', '誰かの名前が刻まれている': "Someone's name is engraved on it.",
  'ブレードの攻撃': 'Blade damage', 'レーザーの攻撃': 'Laser damage', '体力': 'HP', 'ラッシュの時間': 'Rush time', 'ラッシュの攻撃': 'Rush damage', 'ラッシュの上限': 'Rush limit', '回': '',
  '回避の準備時間': 'Dodge recharge', 'ジャスト回避で回復': 'Heal on perfect dodge',
  '大通り': 'Main street', '広場': 'Plaza', '裏通り': 'Back alley', '交差点': 'Crossing',
  '警察署・入口': 'Station entrance', '警察署・ロビー': 'Station lobby', '警察署・記録室': 'Records room', '警察署・屋上': 'Station roof', 'リコ': 'Riko',
  'はじめてのクリア': 'First clear', '回収したパーツ': 'Parts salvaged', 'クリア': 'Clear', '5分間 生き残った': 'Survived 5 minutes',
});
