// アプリのメニュー：下の5つのタブ（ホーム・装備ボックス・戦闘・ガチャ・オプション）
// onehand.html の最後で読む。戦いを始めるときは startRun（onehand.html）を呼ぶ
'use strict';
const $ = id => document.getElementById(id);

// ---------- 絵文字を使わない、線の絵（SVG） ----------
const ICON = {
  home: '<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>',
  box: '<path d="M3 8l9-5 9 5v8l-9 5-9-5z"/><path d="M3 8l9 5 9-5M12 13v8" fill="none"/>',
  battle: '<path d="M5 3l9 9-2 2-9-9V3zM19 3v2l-9 9-2-2 9-9zM5 19l4-4 2 2-4 4H5zM19 21l-4-4 2-2 4 4v2z"/>',
  gacha: '<path d="M21 6.5l-3.5 3.5-3-1-1-3L17 2.5a5.5 5.5 0 00-7 7L3 16.5a2.1 2.1 0 003 3l7-7a5.5 5.5 0 007-7z"/>',
  part: '<path d="M12 2l8.7 5v10L12 22l-8.7-5V7z"/><circle cx="12" cy="12" r="3.5" fill="#0b0f18"/>',
  opt: '<path d="M12 8a4 4 0 100 8 4 4 0 000-8zM10.5 2h3l.5 3 2 1 2.6-1.7 2.1 2.1L19 9l1 2 3 .5v3l-3 .5-1 2 1.7 2.6-2.1 2.1L16 20l-2 1-.5 3h-3l-.5-3-2-1-2.6 1.7-2.1-2.1L5 17l-1-2-3-.5v-3l3-.5 1-2-1.7-2.6 2.1-2.1L8 5l2-1z" fill-rule="evenodd"/>',
  blade: '<path d="M15 2h3v3L9 14l-3-3zM6 12l3 3-2 2 2 2-2 2-2-2-2 2-1-1 2-2-2-2 2-2 2 2z"/>',
  gun: '<path d="M2 8h16l3 2v3H11l-1 2H7l-1 5H3l1-5H2z"/>',
  coat: '<path d="M8 3l4 3 4-3 5 4-2 5-2-1v10H7V11l-2 1-2-5z"/>',
  charm: '<path d="M12 2a3 3 0 013 3h-6a3 3 0 013-3zM7 6h10l2 7-7 9-7-9z"/>',
  dia: '<path d="M6 3h12l4 6-10 12L2 9z"/>',
  // ホームの線の絵（線だけで描く。class ln）
  bell: '<path d="M6 17v-6a6 6 0 0112 0v6l1.5 2h-15z"/><path d="M10 21.5h4"/>',
  mission: '<path d="M5 4h14v17H5z"/><path d="M9 4V2.5h6V4M8.5 12.5l2.5 2.5 4.5-5"/>',
  gift: '<path d="M4 9h16v4H4zM5.5 13v8h13v-8M12 9v12"/><path d="M12 9c-1-3-5-4.6-5.6-2.4C5.9 8.6 9.4 9 12 9c2.6 0 6.1-.4 5.6-2.4C17 4.4 13 6 12 9z"/>',
  shop: '<path d="M2 4h3l2.5 11h11L21 7H6.2"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
  quest: '<path d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5z"/><path d="M12 7.5l1.3 2.7 3 .4-2.2 2 .6 2.9-2.7-1.5-2.7 1.5.6-2.9-2.2-2 3-.4z"/>',
  next: '<path d="M9 5l7 7-7 7"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  play: '<path d="M3 5h18v14H3z"/><path d="M10 9v6l5-3z"/>',
  rate: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  // 通貨：クレジット（カード）と装備パーツ（六角ナット）
  credit: '<path d="M3.5 7h17v10h-17z"/><path d="M3.5 10h17M6.5 14h4"/>',
  epart: '<path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z"/><circle cx="12" cy="12" r="3.2"/>',
  cr: '<path d="M3 3h18v18H3zM5 5v14h14V5z" fill-rule="evenodd"/><path d="M12 7l5 5-5 5-5-5z"/>',
};
const lnsvg = (k, cls = '') => EMB[k] ? emsvg(k, cls) : `<svg class="ic ln ${cls}" viewBox="0 0 24 24">${ICON[k]}</svg>`;
// ひし形の枠（白い線・黒っぽい面）
const CUR = { cr: ['credit', () => SAVE.cr || 0, 'クレジット'], dia: ['epart', () => SAVE.dia || 0, '装備パーツ'] };
// 所持数の四角い枠。左端に通貨のアイコンが重なる。＋はショップ（準備中）
const curBox = k => `<span class="cur" title="${tr(CUR[k][2])}"><span class="curIc">${lnsvg(CUR[k][0])}</span><b>${CUR[k][1]().toLocaleString('en-US')}</b><button class="hplus" data-soon="ショップ" aria-label="+">${lnsvg('plus')}</button></span>`;
const cIc = k => lnsvg(CUR[k][0], 'sm');
// 上の段に出す通貨（ホームは自分で出す）
const TOP_CUR = { box: ['cr'], gacha: ['cr', 'dia'] };
// ホーム以外のタブの左上に出すタイトル（どのタブも同じデザイン）
const TITLE_EN = { box: 'EQUIPMENT', battle: 'SORTIE', gacha: 'WORKSHOP', opt: 'OPTIONS' };
const pageTitle = t => `<div class="ptitle"><b>${tr(TABS.find(x => x[0] === t)[1])}</b><small>${TITLE_EN[t]}</small></div>`;
// 重ねて出す画面：下からすっと出す・消す
function ovOpen(id) {
  const el = $(id); clearTimeout(el._t); el.hidden = false; void el.offsetWidth; el.classList.add('open');
}
function ovClose(id) {
  const el = $(id); el.classList.remove('open'); clearTimeout(el._t); el._t = setTimeout(() => { el.hidden = true; }, 220);
}
const DIAMOND = '<svg class="dmd" viewBox="0 0 100 100" preserveAspectRatio="none"><polygon points="50,1.5 98.5,50 50,98.5 1.5,50"/></svg>';
// ひし形のボタンの枠：細い二重線。外側の線は右上と左下に切れ目を入れ、上下の角に小さなひし形、左右の角に短い線を添える
//   fill：黒に近い半透明の面 / o：外側の線（切れ目あり）/ i：内側の線（細く、薄く）/ acc：角の飾り
const DIAMOND2 = `<svg class="dmd2" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
  <polygon class="fill" points="50,4 96,50 50,96 4,50"/>
  <path class="o" d="M50 3L74 27M80 33L97 50L50 97L26 73M20 67L3 50L50 3"/>
  <polygon class="i" points="50,12 88,50 50,88 12,50"/>
  <path class="acc" d="M-9 50H-2M102 50H109"/>
  <polygon class="orn" points="50,-9 53,-6 50,-3 47,-6"/><polygon class="orn" points="50,103 53,106 50,109 47,106"/>
</svg>`;
// ---------- 紋章のアイコン ----------
// 「機能を説明する絵」ではなく「この世界に昔からある紋章・刻印」として描く。
// 決まり：48×48 の中に、細い線（基本 1.35、細線 .th は 0.9）だけで描く。塗りは小さな点（.f）だけ。
//         左右対称にしすぎない。枝・枯れた花・羽根・天体・幾何学を少しずつ。余白を多く。
//         .dt は「細かな飾り」：選ばれていないときは薄く、選ばれると浮かび上がる（形は変えない）。
const EMB = {
  // ホーム：小さな門のアーチと尖塔の星、左下に枝
  home: '<path d="M11 37H37"/><path d="M14 37V25.5A10 10 0 0 1 34 25.5V37"/><path class="th" d="M18.5 37V27A5.5 5.5 0 0 1 29.5 27V37"/>'
    + '<path class="th" d="M24 15.5V9.5"/><circle class="f" cx="24" cy="8" r="1.1"/><circle class="f" cx="24" cy="31.5" r=".85"/>'
    + '<path class="th" d="M9.5 37q-1.6-5 1.8-9.2"/><path class="th" d="M10.6 31.6q-2.7-.3-3.5-2.6q2.5-.1 3.5 2.6z"/>'
    + '<path class="th dt" d="M14 25.5h-2.6M34 25.5h3.6"/><circle class="f dt" cx="39.5" cy="12" r=".7"/><circle class="f dt" cx="36.2" cy="8.6" r=".45"/>',
  // 装備：細い刃と、枝のように伸びる鍔。柄に結んだ葉
  box: '<path d="M24 5.5L26.1 29H21.9Z"/><path class="th" d="M24 9.5V26.5"/><path d="M15.5 30.6Q24 27.6 32.5 30.6"/>'
    + '<path d="M24 30.2V38.4"/><circle cx="24" cy="40.6" r="1.7"/><path class="th" d="M32.5 30.6q4.2.2 5.8-3.6"/>'
    + '<path class="th" d="M37.1 28.3q2.6-1.4 2.2-4.2q-2.3 1.4-2.2 4.2z"/><path class="th" d="M15.5 30.6q-2.1 1.8-1.3 4.1"/>'
    + '<circle class="f dt" cx="24" cy="18" r=".8"/><path class="th dt" d="M21.6 34.3h4.8"/><circle class="f dt" cx="40.6" cy="21.4" r=".55"/>',
  // 出撃：方位の線と、片側だけの翼
  battle: '<path class="th" d="M24 6.5V41.5"/><path d="M24 16.5L27.2 24L24 31.5L20.8 24Z"/><path class="th" d="M14.5 24H20.8M27.2 24H28.6"/>'
    + '<path class="th" d="M13.4 31.4A11.5 11.5 0 0 1 17.2 14.5"/>'
    + '<path d="M28 21.4Q34.2 14.2 41.6 14.6Q37 19.2 29.2 22.8"/><path class="th" d="M29.2 22.8Q35.6 20.6 40.2 22.2Q35.2 25.6 28.6 25.2"/><path class="th" d="M28.6 25.2Q33.6 26 36.6 29.6Q31.6 29.6 27.6 26.6"/>'
    + '<circle class="f" cx="24" cy="6" r="1"/><circle class="f dt" cx="24" cy="42" r=".7"/><path class="th dt" d="M11.6 24h1.6"/><circle class="f dt" cx="10.8" cy="15.6" r=".55"/>',
  // 整備室：欠けた歯車の輪と、そこを抜けて伸びる蔓とつぼみ
  gacha: '<path d="M13.6 31.1A11 11 0 1 1 28.3 33"/>'
    + '<path class="th" d="M11 24H8.4M12.7 18.2l-2.2-1.4M17.2 14.1l-1.2-2.3M23.2 13.1l.2-2.6M28.8 15.3l1.6-2M32.3 20.2l2.5-.9M32.8 26.3l2.5.5"/>'
    + '<circle cx="22" cy="24" r="3.2"/><path class="th" d="M33 42Q31 34 36 30Q41 26 37.5 19.2"/>'
    + '<path class="th" d="M35.8 31.2q3.4-.4 4.4-3.2q-3.2.1-4.4 3.2z"/><path d="M37.5 19.2q-2.3-2.5 0-5.4q2.3 2.9 0 5.4z"/>'
    + '<circle class="f dt" cx="22" cy="24" r=".9"/><path class="th dt" d="M33.6 38.4q-2.7-.8-3.5-3.1"/><circle class="f dt" cx="41" cy="12.6" r=".5"/>',
  // オプション：天体と、傾いた軌道。内に三日月
  opt: '<circle cx="24" cy="24" r="8.5"/><ellipse class="th" cx="24" cy="24" rx="17" ry="5.6" transform="rotate(-22 24 24)"/>'
    + '<path class="th" d="M26.6 17.4A7 7 0 0 1 26.6 30.6A9.6 9.6 0 0 0 26.6 17.4Z"/><circle class="f" cx="38.1" cy="16.2" r="1.3"/>'
    + '<path class="th dt" d="M24 6.4v2.6M24 39v2.6M8.4 24H11"/><circle class="f dt" cx="11.2" cy="33.4" r=".6"/><circle class="f dt" cx="36" cy="37" r=".45"/>',
  // お知らせ：吊られた鐘と、吊り金具から伸びる小枝
  bell: '<path class="th" d="M24 7V12.6"/><path d="M17.2 30Q17.6 14.2 24 13Q30.4 14.2 30.8 30Z"/><path class="th" d="M14.6 30H33.4"/>'
    + '<circle class="f" cx="24" cy="33.6" r="1.2"/><path class="th" d="M24 10.4Q30 8 34.4 11.2"/><path class="th" d="M31.2 9.8q1.6-2.6 4.2-2.6q-1 2.6-4.2 2.6z"/>'
    + '<path class="th dt" d="M19.6 22.4h8.8"/><circle class="f dt" cx="37.4" cy="14.4" r=".55"/>',
  // ミッション：刻みの入った石板と、羽根ペン
  mission: '<path d="M13 39V14Q20 8.6 27 12"/><path d="M13 39H29V21"/><path class="th" d="M17 20h7M17 25h8M17 30h5.5"/>'
    + '<path d="M38.6 7.4Q31 18 26.6 34.4"/><path class="th" d="M38.6 7.4q-1.6 8-9.2 13.8M38.6 7.4q-6 3.2-9.6 10.2"/>'
    + '<circle class="f dt" cx="26.4" cy="35.4" r=".8"/><path class="th dt" d="M17 35h3.5"/>',
  // プレゼント：リボンで束ねた枯れ花
  gift: '<path class="th" d="M24 40.5L22 22.2M24 40.5L26.6 21M24 40.5L19.2 25.2"/><circle cx="22" cy="19.5" r="2.7"/><circle cx="27" cy="18" r="2.2"/>'
    + '<path class="th" d="M19.2 25.2q-3-3-1.8-6.6q2.8 2.4 1.8 6.6z"/><path d="M20.4 33.6Q24 32 27.6 33.6"/><path class="th" d="M24 33.2l-4.4 6M24 33.2l3.6 6.6"/>'
    + '<circle class="f dt" cx="22" cy="19.5" r=".8"/><circle class="f dt" cx="27" cy="18" r=".7"/><circle class="f dt" cx="31.6" cy="12.8" r=".5"/>',
  // ショップ：少し傾いた天秤
  shop: '<path class="th" d="M24 9V38"/><path d="M18 39h12"/><path d="M11 15.6L37 12.4"/><path class="th" d="M11 15.6L8 25M11 15.6L14 25M37 12.4L34 21M37 12.4L40 21"/>'
    + '<path d="M7 25Q11 28.6 15 25"/><path d="M33 21Q37 24.6 41 21"/><circle class="f" cx="24" cy="8.4" r="1.1"/>'
    + '<circle class="f dt" cx="11" cy="24.2" r=".7"/><path class="th dt" d="M21 34.4h6"/>',
  // メインクエスト：三日月と、遠くへ続く道
  quest: '<path d="M27 8A13 13 0 1 0 38.4 29.6A10.4 10.4 0 1 1 27 8Z"/><path class="th" d="M9.6 40.4Q17 34.4 22 36.2T36.4 32"/><circle class="f" cx="36.4" cy="32" r="1"/>'
    + '<path class="th" d="M34 12.4l1.1 2.3 2.3 1.1-2.3 1.1-1.1 2.3-1.1-2.3-2.3-1.1 2.3-1.1z"/>',
  // クレジット：刻印のある古い硬貨
  credit: '<circle cx="24" cy="24" r="13.5"/><circle class="th" cx="24" cy="24" r="10.4"/><path class="th" d="M24 16.6l2 5.4 5.4 2-5.4 2-2 5.4-2-5.4-5.4-2 5.4-2z"/><circle class="f" cx="31.4" cy="15.4" r=".9"/>',
  // 装備パーツ：六角の部品に刻まれた輪と小枝
  epart: '<path d="M24 9.5L36.6 16.8V31.2L24 38.5L11.4 31.2V16.8Z"/><circle class="th" cx="24" cy="24" r="5.6"/><path class="th" d="M29.6 24q4-1 5-4.6"/><circle class="f" cx="24" cy="24" r="1"/>',
  // 装備の種類（タイルの仮の絵）
  blade: '<path d="M24 5.5L26.1 29H21.9Z"/><path class="th" d="M24 9.5V26.5"/><path d="M15.5 30.6Q24 27.6 32.5 30.6"/><path d="M24 30.2V38.4"/><circle cx="24" cy="40.6" r="1.7"/><path class="th" d="M32.5 30.6q4.2.2 5.8-3.6"/>',
  gun: '<path d="M8 30.4L34 17.4L37 19.4L12 33.2Z"/><path d="M37 19.4L41.4 17.6"/><path d="M18.2 29.6L17 36.4H20.6L22.2 27.8"/><path class="th" d="M22.2 27.8q3 3 7 2"/><path class="th" d="M25.6 21.6q3-5 8.4-5.6"/><circle class="f" cx="9.8" cy="31.2" r=".8"/>',
  coat: '<path d="M19 9L24 13L29 9L35 13L33 22L31 21V40H17V21L15 22L13 13Z"/><path class="th" d="M24 13V40M21 17.6l3 3 3-3"/><circle class="f" cx="25.8" cy="26" r=".7"/><circle class="f" cx="25.8" cy="31.4" r=".7"/><path class="th" d="M31 30q4.4 1.6 5.4 6.2"/>',
  charm: '<path class="th" d="M24 5.6V12"/><circle cx="24" cy="13.6" r="1.6"/><path d="M24 15.2Q33 25 30 33A7 7 0 0 1 18 33Q15 25 24 15.2Z"/><path class="th" d="M24 33q-3-4 0-8q3 4 0 8zM24 33q-4-1-5-4.2M24 33q4-1 5-4.2"/>',
  // 小さな印
  play: '<path d="M7 24Q24 9.6 41 24Q24 38.4 7 24Z"/><circle class="th" cx="24" cy="24" r="5"/><circle class="f" cx="24" cy="24" r="1.4"/>',
  rate: '<path class="th" d="M9 38.5H39"/><path d="M15 38.5V24M24 38.5V13M33 38.5V28"/><circle class="f" cx="15" cy="22.4" r="1"/><circle class="f" cx="24" cy="11.4" r="1"/><circle class="f" cx="33" cy="26.4" r="1"/><path class="th" d="M15 22.4L24 11.4L33 26.4"/>',
  next: '<path d="M19 13l11 11-11 11"/>',
  back: '<path d="M29 13L18 24l11 11"/>',
  plus: '<path d="M24 13v22M13 24h22"/>',
};
const emsvg = (k, cls = '') => `<svg class="ic em ${cls}" viewBox="0 0 48 48" aria-hidden="true">${EMB[k]}</svg>`;
const svg = (k, cls = '') => EMB[k] ? emsvg(k, cls) : `<svg class="ic ${cls}" viewBox="0 0 24 24">${ICON[k]}</svg>`;
const TABS = [['home', 'ホーム'], ['box', '装備'], ['battle', '出撃'], ['gacha', '整備室'], ['opt', 'オプション']];
let tab = 'home', boxFilter = 'all';

// タブの切り替え：前のページがぼやけて消え → 何もない間 → 新しいページが静かに現れる（音は出さない）
const TAB_FX = { out: 140, blank: 60, in: 170 };   // ミリ秒。onehand.html の #page の transition と合わせる
let tabSeq = 0;
function menuShow(t = tab, anim = false, force = false) {
  const changed = t !== tab || force;
  tab = t;
  $('menu').hidden = false;
  $('tabs').innerHTML = TABS.map(([k, n]) => `<button class="tab ${k === tab ? 'on' : ''}" data-tab="${k}">${svg(k)}<span>${tr(n)}</span></button>`).join('');
  const pg = $('page'), seq = ++tabSeq;
  const fill = () => {
    $('menu').classList.toggle('isHome', tab === 'home');
    $('menu').classList.toggle('isGacha', tab === 'gacha');
    $('menu').classList.toggle('isBattle', tab === 'battle' && sortieView === 'top');
    $('mtop').innerHTML = tab === 'home' ? '' : pageTitle(tab) + `<span class="tcur">${(TOP_CUR[tab] || []).map(curBox).join('')}</span>`;
    $('menu').classList.toggle('isBox', tab === 'box');
    pg.innerHTML = ({ home: pageHome, box: pageBox, battle: pageBattle, gacha: pageGacha, opt: pageOpt })[tab]();
    pg.scrollTop = 0;
    if (tab === 'opt') optBind();
  };
  if (!(anim && changed)) { pg.className = ''; fill(); return; }
  pg.className = 'out';                                   // 1. ぼやけて消える
  setTimeout(() => {
    if (seq !== tabSeq) return;                           // 続けて押されたら、最後の1つだけ
    pg.className = 'blank'; fill();                       // 2. まっさら（中身は見えないまま入れかえる）
    setTimeout(() => {
      if (seq !== tabSeq) return;
      pg.className = 'in';                                // 3. 新しいページが現れる
      requestAnimationFrame(() => requestAnimationFrame(() => { if (seq === tabSeq) pg.className = ''; }));
    }, TAB_FX.blank);
  }, TAB_FX.out);
}
function menuHide() { $('menu').hidden = true; $('page').innerHTML = ''; }   // 設定の部品（id=sets）が2つにならないように消す

// ---------- 1. ホーム：キャラの一枚絵と装備 ----------
function itemCard(id, extra = '') {
  const it = ITEM[id], own = SAVE.inv[id], R = RARITY[it.r];
  return `<button class="item" data-item="${id}" style="--rc:${R.col}" ${extra}>
    <span class="rar">${R.name}</span>${svg(it.slot === 'gun' ? 'gun' : it.slot)}
    <span class="nm">${tr(it.name)}</span>${own ? `<span class="lv">Lv${own.lv}</span>` : ''}
    ${Object.values(SAVE.eq).includes(id) ? `<span class="eqm">${tr('装備中')}</span>` : ''}</button>`;
}
function statRows(g) {
  return [[tr('体力'), OP.hp + Math.round(g.hp)], [tr('ブレードの攻撃'), Math.round(WEAPON.blade.dmg * g.bladeK * 10) / 10],
    [tr('レーザーの攻撃'), Math.round(WEAPON.laser.dmg * g.laserK * 10) / 10], [tr('ラッシュの時間'), (RUSH.time + g.rushT).toFixed(1) + tr('秒')]]
    .map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('');
}
// 左：イベントバナー（今は場所だけ）とメインクエストへの誘導。右：ひし形のボタン
const BANNERS = 3;               // イベントバナーの枚数（仮）
let bannerI = 0;
const HOME_BTNS = [['bell', 'お知らせ'], ['mission', 'ミッション'], ['gift', 'プレゼント'], ['shop', 'ショップ']];
function pageHome() {
  const L = playerLv(), nx = nextStage();
  const quest = nx ? `${tr('1章')}　${nx.st.id}　${tr(nx.st.name)}` : tr('続きは制作中');
  return `<div class="home">
  <img class="homeArt" src="art/concept/leo.jpg" alt="">
  <div class="homeTop">
    <div class="plv">${DIAMOND2}<span><small>Lv</small><b>${L.lv}</b></span></div>
    <i class="vline"></i>
    <span class="pname">${SAVE.name}</span>
    ${curBox('cr')}${curBox('dia')}
  </div>
  <div class="homeBody">
    <div class="homeL">
      <div class="banner"><span class="bnPh">${tr('イベントバナー')}　<b id="bnNo">${bannerI + 1}</b> / ${BANNERS}</span>
        <button class="bnNext" data-bnext aria-label="next">${lnsvg('next')}</button></div>
      <div class="bnDots">${Array.from({ length: BANNERS }, (_, k) => `<button class="bdot ${k === bannerI ? 'on' : ''}" data-bdot="${k}" aria-label="${k + 1}"></button>`).join('')}</div>
      <button class="mq" data-tab="battle">${lnsvg('quest', 'mqi')}<span><small>${tr('メインクエスト')}</small><b>${quest}</b></span>${lnsvg('next', 'mqa')}</button>
    </div>
    <div class="homeR">${HOME_BTNS.map(([k, n]) => `<button class="hbtn" data-home="${k}" data-soon="${n}"><span class="dw">${DIAMOND2}${lnsvg(k)}</span><span class="hl">${tr(n)}</span></button>`).join('')}</div>
  </div>
</div>`;
}
function bannerGo(k) {
  bannerI = (k + BANNERS) % BANNERS;
  const no = $('bnNo'); if (no) no.textContent = bannerI + 1;
  document.querySelectorAll('.bdot').forEach((d, n) => d.classList.toggle('on', n === bannerI));
}
// 装備ボックスの一覧だけ描き直す（スクロールの位置は先頭へ）
// 種類や並びを変えたときは、一覧がぼやけて消えてから、新しい一覧がフェードで現れる
let boxSeq = 0;
function boxRefresh() {
  const g = $('boxGrid'); if (!g) { menuShow('box'); return; }
  const tmp = document.createElement('div'); tmp.innerHTML = pageBox();
  document.querySelector('.boxBar').replaceWith(tmp.querySelector('.boxBar'));   // 押したボタンの見た目はすぐ変える
  const seq = ++boxSeq, ng = tmp.querySelector('.boxGrid');
  g.classList.add('fo');
  setTimeout(() => {
    if (seq !== boxSeq) return;
    ng.classList.add('fo', 'fi'); $('boxGrid').replaceWith(ng);
    requestAnimationFrame(() => requestAnimationFrame(() => ng.classList.remove('fo')));
  }, TAB_FX.out);
}
// 装備したときの「チャキッ」：金属が噛み合う短いクリック2つ（チャ → キッ）
function sfxEquip() {
  noise(0.035, 0.35, 3200, 2.2);                    // チャ：ざらっとした金属のこすれ
  tone('square', 1900, 1300, 0.03, 0.05);
  noise(0.03, 0.45, 5200, 4, 0.065);                // キッ：硬くて高い噛み合い
  tone('triangle', 4200, 3600, 0.05, 0.12, 0.065);
  tone('sine', 2600, 2500, 0.08, 0.05, 0.07);       // かすかな残響
}
// まだ作っていない機能を押したとき
let toastT = 0;
function toast(msg) {
  const t = $('toast'); t.textContent = msg; t.classList.add('on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 1600);
}

// ---------- 2. 装備ボックス ----------
// 右に今の装備4つを四角で。下に持っている装備の一覧（ここだけスクロール）。入手順・レア度順で並び替え
let boxSort = 'rare';   // 並び替えの最初はレア度順
const RANK = { SSR: 0, SR: 1, R: 2, N: 3 };
function boxList() {
  const order = Object.keys(SAVE.inv);   // 入れた順（古いセーブ用）
  const got = id => SAVE.inv[id].got || order.indexOf(id);
  const ids = order.filter(id => ITEM[id] && (boxFilter === 'all' || ITEM[id].slot === boxFilter));
  return boxSort === 'rare'
    ? ids.sort((a, b) => RANK[ITEM[a].r] - RANK[ITEM[b].r] || SAVE.inv[b].lv - SAVE.inv[a].lv || got(b) - got(a))
    : ids.sort((a, b) => got(b) - got(a));
}
function tile(id) {
  const it = ITEM[id], R = RARITY[it.r], on = Object.values(SAVE.eq).includes(id);
  return `<button class="tile ${on ? 'eqd' : ''}" data-item="${id}" style="--rc:${R.col}"><span class="rar">${R.name}</span>
    <span class="art">${svg(it.slot)}</span><span class="tlv">Lv${SAVE.inv[id].lv}</span>${on ? `<span class="eqm">${tr('装備中')}</span>` : ''}</button>`;
}
function pageBox() {
  const eq = Object.keys(SLOTS).map(s => {
    const id = SAVE.eq[s], it = id && ITEM[id], R = it && RARITY[it.r];
    return `<button class="eqs" data-slot="${s}" ${R ? `style="--rc:${R.col}"` : ''}><span class="eqImg ${it ? '' : 'none'}">${svg(s)}${R ? `<span class="rar">${R.name}</span>` : ''}</span>
      <span class="eqTx"><small>${tr(SLOTS[s])}</small><b>${it ? tr(it.name) : tr('なし')}</b>${it ? `<small>Lv${SAVE.inv[id].lv}</small>` : ''}</span></button>`;
  }).join('');
  return `<div class="boxP">
  <div class="boxTop"><img class="boxArt" src="art/concept/leo.jpg" alt=""><div class="eqList">${eq}</div></div>
  <div class="boxBar">
    <div class="chips">${[['all', 'すべて'], ...Object.entries(SLOTS)].map(([k, n]) => `<button class="chip ${k === boxFilter ? 'on' : ''}" data-filter="${k}">${tr(n)}</button>`).join('')}</div>
    <div class="sortRow">
      <span class="seg">${[['new', '入手順'], ['rare', 'レア度順']].map(([k, n]) => `<button class="${k === boxSort ? 'on' : ''}" data-sort="${k}">${tr(n)}</button>`).join('')}</span></div>
  </div>
  <div class="boxGrid" id="boxGrid">${boxList().map(tile).join('') || `<p class="note">${tr('この種類の装備は、まだ持っていません。')}</p>`}</div>
</div>`;
}
function itemSheet(id, keep, view) {
  const it = ITEM[id], own = SAVE.inv[id], R = RARITY[it.r], lv = own ? own.lv : 1, cap = capOf(id);
  const on = SAVE.eq[it.slot] === id, top = lv >= cap, cost = own ? upCost(id) : 0;
  const fx = Object.entries(it.fx);
  $('sheetBody').innerHTML = `<div class="sheetHd" style="--rc:${R.col}">${svg(it.slot)}<div><span class="rar">${R.name}</span> <small>${tr(SLOTS[it.slot])}</small><h3>${tr(it.name)}</h3>
    <small>Lv ${lv} / ${cap}　<span class="dimx">${tr('上限')} ${cap} / ${LV.capMax}</span></small></div></div>
    ${it.text ? `<p class="flavor">${tr(it.text)}</p>` : ''}
    <div class="fx">${fx.length ? fx.map(([k, v]) => `<div><span>${tr(FX_NAME[k][0])}</span><b>${FX_NAME[k][1](fxAt(v, lv))}${!top ? `<i class="nx"> → ${FX_NAME[k][1](fxAt(v, lv + 1))}</i>` : ''}</b></div>`).join('') : `<div><span>${tr('効果なし')}</span></div>`}</div>
    ${own ? `<button class="go up" data-up="${id}" ${canUp(id) ? '' : 'disabled'}>${top ? tr('上限まで強化済み') : `${tr('強化')}　${cIc('cr')} ${cost.toLocaleString('en-US')}`}</button>` : ''}
    <p class="note">${tr('クレジットで強化できます。同じ装備をもう一度手に入れると、強化の上限が {0} 上がります（最大 Lv{1}）。', LV.capStep, LV.capMax)}</p>
    <div class="btnrow">${view && !own ? '' : on ? (it.slot === 'charm' ? `<button class="go small" data-unequip="charm">${tr('外す')}</button>` : `<button class="go small" disabled>${tr('装備中')}</button>`)
      : `<button class="go small" data-equip="${id}">${tr('装備する')}</button>`}<button class="go small ghost" data-close>${tr('閉じる')}</button></div>`;
  if (!keep) ovOpen('sheet');
}

// ---------- 3. 戦闘：ストーリーとサバイバー ----------
// 出撃タブ：同じ大きさ・同じ決まりの2枚のパネル（背景の絵だけ違う）。ストーリーを押すとステージ選びへ
let sortieView = 'top';   // 'top' | 'story'
const MODES = [
  { k: 'story', no: '01', name: 'ストーリーモード', en: 'STORY MODE', text: '物語を進め、世界の謎を解き明かす。', bg: 'art/bg/story.svg', act: 'data-sview="story"', cta: 'ステージを選ぶ' },
  { k: 'surv', no: '02', name: 'サバイバーモード', en: 'SURVIVOR MODE', text: '押し寄せる敵を撃退し、限界まで生き残る。', bg: 'art/bg/survivor.svg', act: 'data-surv', cta: '出撃' },
];
const mmss = t => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
function modeInfo(k) {
  if (k === 'story') { const nx = nextStage(); return nx ? `${tr('次')}　${nx.st.id} ${tr(nx.st.name)}` : tr('続きは制作中'); }
  return `${SAVE.survAt ? tr('つぎは {0} から', mmss(SAVE.survAt)) + '　' : ''}${tr('最高記録')}　${mmss(SAVE.best.survive || 0)}`;
}
function pageBattle() {
  if (sortieView === 'story') return pageStory();
  return `<div class="sortieP">${MODES.map(m => `<button class="mPanel m-${m.k}" ${m.act}>
    <img class="mBg" src="${m.bg}" alt=""><span class="mShade"></span><span class="frame"></span>
    <span class="mNo">${m.no}</span><span class="mInfo">${modeInfo(m.k)}</span>
    <span class="mTx"><b>${tr(m.name)}</b><small>${m.en}</small><i>${tr(m.text)}</i></span>
    <span class="mGo">${tr(m.cta)}${lnsvg('next', 'sm')}</span></button>`).join('')}</div>`;
}
function pageStory() {
  return `<div class="storyHd"><button class="go small ghost" data-sview="top">${lnsvg('back', 'sm')}${tr('戻る')}</button>
    <div><b>${tr('ストーリーモード')}</b><small>${tr('1章　終わりの通告')}</small></div></div>
  <div class="stages">${STAGES.map((st, i) => {
    const open = !st.soon && stageOpen(i), done = SAVE.cleared[st.id];
    const tag = st.soon ? tr('制作中') : !open ? tr('前のステージをクリア') : done ? tr('クリア済み') : `${cIc('dia')}${st.first}`;
    return `<button class="stage ${st.kind === 'boss' || st.boss ? 'boss' : ''} ${open ? '' : 'lock'} ${done ? 'done' : ''}" ${open ? `data-stage="${i}"` : 'disabled'}>
      <span class="sid">${st.id}</span><span class="snm">${tr(st.name)}${st.kind === 'boss' || st.boss ? ` <em>BOSS</em>` : ''}</span><span class="stag">${tag}</span></button>`;
  }).join('')}</div>`;
}

// ---------- 4. ガチャ ----------
// 上に限定合成・通常合成のタブ → その下に「詳細」「提供割合」→ まん中にイラスト（予定）→ 下に1回合成・10回合成
let gTab = 'lim';
const GTABS = ['lim', 'pre', 'nor'];
function gButtons(kind) {
  const set = GSET[kind], [c1, c10] = set.cost, have = SAVE[set.cur] || 0, st = oneState(kind);
  const one = st === 'free' ? `<span class="gcost free">${tr('1日1回 無料')}</span>`
    : st === 'ad' ? `<span class="gcost free">${lnsvg('play', 'sm')}${tr('広告を見て 無料')}</span>`
    : `<span class="gcost">${cIc(set.cur)}${c1.toLocaleString('en-US')}</span>`;
  const okOne = st !== 'one' || have >= c1, okTen = have >= c10;
  return `<button class="gbtn fb ${st !== 'one' ? 'gold' : ''}" data-gpull="${kind}:${st}" ${okOne ? '' : 'disabled'}><b>${tr('1回合成')}</b>${one}</button>
    <button class="gbtn fb" data-gpull="${kind}:ten" ${okTen ? '' : 'disabled'}><b>${tr('10回合成')}</b><span class="gcost">${cIc(set.cur)}${c10.toLocaleString('en-US')}</span></button>`;
}
const endText = iso => { const d = new Date(iso); return tr('{0}/{1} {2}:{3} まで', d.getMonth() + 1, d.getDate(), d.getHours(), String(d.getMinutes()).padStart(2, '0')); };
// まん中：イラストを置く場所。限定合成はピックアップの装備を出す
function gArt(kind) {
  const set = GSET[kind];
  if (!pickOn(set)) return `<div class="gArt"><span>${tr(set.name)}</span><small>${tr('イラスト予定')}</small></div>`;
  const P = set.pick, ids = RORDER.slice().reverse().map(r => P.items[r]).filter(Boolean);
  return `<div class="gArt pick"><em class="pkTag">PICK UP</em><span>${tr(P.title)}</span><small>${endText(P.end)}</small>
    <div class="pkList">${ids.map(id => { const it = ITEM[id], R = RARITY[it.r];
      return `<button class="pkItem" data-item-view="${id}" style="--rc:${R.col}"><span class="rar">${R.name}</span>${it.lim ? `<span class="limTag">${tr('限定')}</span>` : ''}${svg(it.slot)}<b>${tr(it.name)}</b><small>${tr('提供割合UP')}</small></button>`; }).join('')}</div>
    <small class="pkNote">${tr('イラスト予定')}</small></div>`;
}
// 天井までの残り：細い線のゲージと、あと何回
function gCeil(kind) {
  const set = GSET[kind], left = ceilLeft(kind), k = 1 - left / set.ceil, pk = ceilItem(set);
  const what = pk ? tr(pk.name) : tr('{0} 確定', topR(set));
  return `<div class="gCeil"><div class="gcT"><span>${tr('天井')}</span><b>${what}</b><em>${tr('あと {0} 回', left)}</em></div><div class="gcBar"><i style="width:${(k * 100).toFixed(1)}%"></i></div></div>`;
}
function gBody(kind) {
  return `<div class="gInfo"><button class="ginfo fb" data-ginfo="detail">${lnsvg('mission', 'sm')}${tr('ガチャの詳細')}</button><button class="ginfo fb" data-ginfo="rate">${lnsvg('rate', 'sm')}${tr('提供割合')}</button></div>
  ${gArt(kind)}
  ${gCeil(kind)}
  <div class="gPull">${gButtons(kind)}</div>`;
}
function pageGacha() {
  return `<div class="gachaP">
  <div class="gTabs">${GTABS.map(k => `<button class="${k === gTab ? 'on' : ''}" data-gtab="${k}">${tr(GSET[k].name)}</button>`).join('')}</div>
  <div class="gBody" id="gBody">${gBody(gTab)}</div>
</div>`;
}
// 限定・通常の切り替えもフェードで
let gSeq = 0;
function gTabGo(k) {
  if (k === gTab) return; gTab = k;
  document.querySelectorAll('.gTabs button').forEach(b => b.classList.toggle('on', b.dataset.gtab === k));
  const body = $('gBody'), seq = ++gSeq; body.classList.add('fo');
  setTimeout(() => { if (seq !== gSeq) return; body.innerHTML = gBody(k); body.classList.add('fi'); requestAnimationFrame(() => requestAnimationFrame(() => body.classList.remove('fo', 'fi'))); }, TAB_FX.out);
}
// 詳細・提供割合のシート
function gInfo(what) {
  const set = GSET[gTab], cur = tr(set.cur === 'dia' ? '装備パーツ' : 'クレジット'), [c1, c10] = set.cost, pk = pickOn(set);
  const DESC = { lim: '装備パーツで組み立てる合成です。期間中は、限定合成でしか手に入らないピックアップの装備が出ます。',
    pre: '装備パーツで組み立てる、精度の高い合成です。値段と確率は限定合成と同じで、ピックアップはありません。',
    nor: 'クレジットで組み立てる合成です。弱い装備が出やすくなります。' };
  let body;
  if (what === 'detail') {
    body = `<h3 class="shTitle">${tr(set.name)}　${tr('ガチャの詳細')}</h3>
    <div class="fx">
      <div><span>${tr('1回合成')}</span><b>${tr('1日1回 無料')} → ${tr('広告を見て 無料')} → ${cur} ${c1.toLocaleString('en-US')}</b></div>
      <div><span>${tr('10回合成')}</span><b>${cur} ${c10.toLocaleString('en-US')}</b></div>
      <div><span>${tr('10回合成の確定')}</span><b>${tr('{0}以上 1つ', set.guar)}</b></div>
      <div><span>${tr('天井')}</span><b>${tr('{0} 回目で {1} 確定', set.ceil, ceilItem(set) ? tr(ceilItem(set).name) : topR(set))}</b></div>
      ${pk ? `<div><span>${tr('ピックアップ')}</span><b>${RORDER.slice().reverse().filter(r => set.pick.items[r]).map(r => `${r} ${tr(ITEM[set.pick.items[r]].name)}`).join('、')}</b></div>
      <div><span>${tr('期間')}</span><b>${endText(set.pick.end)}</b></div>` : ''}
    </div>
    <p class="note">${tr(DESC[gTab])}</p>
    ${pk ? `<p class="note">${tr('ピックアップの装備は、そのレア度が出たときの {0}% を占めます。', Math.round(set.pick.share * 100))}</p>` : ''}
    <p class="note">${tr('同じ装備が出ると、その装備の強化の上限が {0} 上がります（最大 Lv{1}）。上限が最大のときは装備パーツに変わります。', LV.capStep, LV.capMax)}</p>
    <p class="note">${tr(ceilItem(set) ? '天井：ピックアップの {0} が出ないまま {1} 回引くと、{1} 回目で必ず出ます。出たら数え直します。' : '天井：{0} が出ないまま {1} 回引くと、{1} 回目で必ず出ます。出たら数え直します。', ceilItem(set) ? tr(ceilItem(set).name) : topR(set), set.ceil)}</p>
    <p class="note">${tr('無料の回数は、毎日0時に戻ります。')}</p>`;
  } else {
    const tb = rateTable(set);
    const rows = tb.map(x => `<div class="rhd" style="--rc:${RARITY[x.r].col}"><span class="rar">${x.r}</span><b>${x.v}%</b></div>` +
      x.items.map(({ it, p, pick }) => `<div class="rit ${pick ? 'pk' : ''}"><span>${svg(it.slot)}${tr(it.name)}${pick ? ` <em>PICK UP</em>` : ''}</span><b>${(Math.round(p * 1000) / 1000).toFixed(3)}%</b></div>`).join('')).join('');
    const none = RORDER.filter(r => !set.rates[r]);
    body = `<h3 class="shTitle">${tr(set.name)}　${tr('提供割合')}</h3>
    <div class="rtable">${rows}</div>${none.length ? `<p class="note">${tr('{0} は出ません。', none.join('・'))}</p>` : ''}`;
  }
  $('sheetBody').innerHTML = body + `<div class="btnrow"><button class="go small ghost" data-close>${tr('閉じる')}</button></div>`;
  ovOpen('sheet');
}
function gachaPull(spec) {
  const [kind, how] = spec.split(':');
  if (how === 'ad') return showAd(() => gachaPull2(kind, 'ad'));
  gachaPull2(kind, how);
}
function gachaPull2(kind, how) {
  const res = pull(kind, how); if (!res) return;
  SFX.just(); buzz(20);
  $('gresList').innerHTML = res.map((r, i) => {
    const R = RARITY[r.it.r];
    const tag = r.kind === 'new' ? `<span class="new">NEW</span>` : r.kind === 'cap' ? `<span class="up">${tr('上限')} Lv${r.cap}</span>` : `<span class="up">${cIc('dia')}+${r.dia}</span>`;
    return `<div class="gcard r${r.it.r}" style="--rc:${R.col};animation-delay:${i * 0.12}s"><span class="rar">${R.name}</span>${svg(r.it.slot)}<span class="nm">${tr(r.it.name)}</span>${tag}</div>`;
  }).join('');
  $('gres').classList.toggle('ten', res.length > 1);
  ovOpen('gres');
  if (res.some(r => r.it.r === 'SSR')) setTimeout(() => SFX.finish(), 300);
  menuShow('gacha');
}
// 広告（試作なので、本物の広告ではなく5秒の仮の画面）
function showAd(done) {
  let n = 5; ovOpen('adOv'); $('adN').textContent = n;
  const iv = setInterval(() => { n--; $('adN').textContent = n; if (n <= 0) { clearInterval(iv); ovClose('adOv'); done(); } }, 1000);
}

// ---------- 5. オプション ----------
function pageOpt() {
  return `<div class="card"><h3>${tr('音と振動')}</h3>
    <div class="set"><label for="o_vol">${tr('音量')}</label><output id="ov_vol">${Math.round(SAVE.opt.vol * 100)}%</output><input type="range" id="o_vol" min="0" max="1" step="0.05" value="${SAVE.opt.vol}"></div>
    <div class="set"><label class="chk"><input type="checkbox" id="o_vib" ${SAVE.opt.vib ? 'checked' : ''}>${tr('振動')}</label></div></div>
  <div class="card"><h3>${tr('言語')}</h3><div class="btnrow"><button class="go small ${LANG === 'ja' ? 'on' : ''}" data-lang="ja">日本語</button><button class="go small ${LANG === 'en' ? 'on' : ''}" data-lang="en">English</button></div></div>
  <div class="card"><h3>${tr('操作の判定（この端末に保存）')}</h3><div id="sets"></div>
    <div class="btnrow"><button class="go small" id="reset">${tr('初期値に戻す')}</button></div></div>
  <div class="card"><h3>${tr('データ')}</h3><p class="note">${tr('装備パーツ・クレジット・装備・クリアの記録を消して、最初からにします。')}</p>
    <div class="btnrow"><button class="go small danger" data-wipe>${tr('データを消す')}</button></div></div>`;
}
function optBind() {
  renderSets();
  $('reset').addEventListener('click', () => { Object.assign(GCFG, GCFG_DEFAULT); saveGcfg(); renderSets(); });
  const v = $('o_vol');
  v.addEventListener('input', () => { SAVE.opt.vol = +v.value; $('ov_vol').textContent = Math.round(SAVE.opt.vol * 100) + '%'; applyVolume(); saveGame(); });
  v.addEventListener('change', () => { unlockAudio(); applyVolume(); SFX.just(); });
  $('o_vib').addEventListener('change', e => { SAVE.opt.vib = e.target.checked ? 1 : 0; saveGame(); buzz(30); });
}

// ---------- 押されたときの処理（まとめて受ける） ----------
document.addEventListener('click', e => {
  const b = e.target.closest('button, [data-close]'); if (!b) return;
  const d = b.dataset;
  if (d.tab) { unlockAudio(); applyVolume(); if (d.tab === 'battle' && (tab !== 'battle' || sortieView !== 'top')) sortieView = 'top'; menuShow(d.tab, true, d.tab === 'battle' && tab === 'battle'); return; }
  if (d.bnext !== undefined) { bannerGo(bannerI + 1); return; }
  if (d.bdot) { bannerGo(+d.bdot); return; }
  if (d.home) { document.querySelectorAll('.hbtn').forEach(x => x.classList.toggle('sel', x === b)); }
  if (d.soon) { toast(tr('{0}は準備中です', tr(d.soon))); return; }
  if (d.filter) { boxFilter = d.filter; boxRefresh(); return; }
  if (d.sort) { boxSort = d.sort; boxRefresh(); return; }
  if (d.slot) { boxFilter = boxFilter === d.slot && tab === 'box' ? 'all' : d.slot; tab === 'box' ? boxRefresh() : menuShow('box', true); return; }
  if (d.item) { itemSheet(d.item); return; }
  if (d.equip) { equip(d.equip); ovClose('sheet'); unlockAudio(); applyVolume(); sfxEquip(); buzz(12); menuShow(); return; }
  if (d.unequip) { unequip(d.unequip); ovClose('sheet'); menuShow(); return; }
  if (d.up) { if (upgrade(d.up)) { unlockAudio(); applyVolume(); SFX.just(); buzz(15); itemSheet(d.up, true); menuShow(); } return; }
  if (d.close !== undefined) { ovClose('sheet'); return; }
  if (d.gpull) { unlockAudio(); applyVolume(); gachaPull(d.gpull); return; }
  if (d.gtab) { gTabGo(d.gtab); return; }
  if (d.ginfo) { gInfo(d.ginfo); return; }
  if (d.itemView) { itemSheet(d.itemView, false, true); return; }
  if (d.gclose !== undefined) { ovClose('gres'); return; }
  if (d.stage !== undefined) { startRun({ kind: 'stage', stage: STAGES[+d.stage] }); return; }
  if (d.sview) { sortieView = d.sview; menuShow('battle', true, true); return; }
  if (d.surv !== undefined) { startRun({ kind: 'survivor' }); return; }
  if (d.lang) { const u = new URL(location.href); u.searchParams.set('lang', d.lang); location.href = u.toString(); return; }
  if (d.wipe !== undefined) { if (confirm(tr('本当に消しますか？ もとに戻せません。'))) { resetGame(); menuShow('home'); } return; }
});

Object.assign(EN, {
  '装備パーツ': 'Gear parts', 'クレジット': 'Credits', '上限': 'Cap', '強化': 'Upgrade', '上限まで強化済み': 'Upgraded to cap',
  'クレジットで強化できます。同じ装備をもう一度手に入れると、強化の上限が {0} 上がります（最大 Lv{1}）。': 'Upgrade with credits. Getting the same item again raises the cap by {0} (max Lv{1}).',
  '装備パーツで組み立てる': 'Build with gear parts', 'クレジットで支給品を申請する': 'Request supplies with credits',
  '10回は SR以上が1つ確定。装備パーツは敵を倒すと落ちるほか、ストーリーとサバイバーのクリアで手に入ります。': '×10 guarantees one SR or better. Enemies drop gear parts; you also get them by clearing Story and Survivor.',
  '装備パーツより弱い装備が出やすい。10回は R以上が1つ確定。': 'Mostly weaker gear than with gear parts. ×10 guarantees one R or better.',
  '限定合成': 'Limited build', '通常合成': 'Standard build', 'ガチャの詳細': 'Details', '提供割合': 'Rates', 'イラスト予定': 'Illustration coming',
  '天井': 'Pity', 'あと {0} 回': '{0} left', '{0} 確定': '{0} guaranteed', '{0} 回目で {1} 確定': '{1} guaranteed on pull {0}', '天井：ピックアップの {0} が出ないまま {1} 回引くと、{1} 回目で必ず出ます。出たら数え直します。': 'Pity: if the pick-up {0} has not appeared in {1} pulls, pull {1} gives it. The count restarts when it appears.', '天井：{0} が出ないまま {1} 回引くと、{1} 回目で必ず出ます。出たら数え直します。': 'Pity: if no {0} has appeared in {1} pulls, pull {1} gives one. The count restarts when it appears.', '1回合成': 'Build ×1', '10回合成': 'Build ×10', '1日1回 無料': 'Free once a day', '広告を見て 無料': 'Free with an ad', '10回合成の確定': '×10 guarantee',
  '{0}以上 1つ': 'One {0} or better', '精密合成': 'Precision build', 'ピックアップ': 'Pickup', '期間': 'Period', '提供割合UP': 'Rate up',
  '{0}/{1} {2}:{3} まで': 'Until {0}/{1} {2}:{3}',
  '装備パーツで組み立てる、強い装備が出やすい合成です。期間中はピックアップの装備が出やすくなります。': 'Built with gear parts. Strong gear is more likely, and pickup gear even more so during the event.',
  '装備パーツで組み立てる、精度の高い合成です。値段と確率は限定合成と同じで、ピックアップはありません。': 'Built with gear parts. Same price and rates as the limited build, without a pickup.',
  '装備パーツで組み立てる合成です。期間中は、限定合成でしか手に入らないピックアップの装備が出ます。': 'Built with gear parts. During the event, pickup gear found only in the limited build appears.',
  '限定': 'Limited', '暁の光刃': 'Dawn blade', '暁の徽章': 'Dawn badge',
  '夜明けの色をした刃。触れると、少しだけ冷たい': 'A blade the color of dawn. Slightly cold to the touch.',
  '配属の日にもらった徽章を、誰かが磨き直した': 'The badge from his first day, polished again by someone.',
  'クレジットで組み立てる合成です。弱い装備が出やすくなります。': 'Built with credits. Weaker gear is more likely.',
  'ピックアップの装備は、そのレア度が出たときの {0}% を占めます。': 'Pickup gear makes up {0}% of its rarity.',
  '装備パーツで組み立てる、強い装備が出やすい合成です。': 'Built with gear parts. Strong gear is more likely.',
  'クレジットで組み立てる合成です。限定合成より弱い装備が出やすくなります。': 'Built with credits. Weaker gear is more likely than in the limited build.',
  '同じ装備が出ると、その装備の強化の上限が {0} 上がります（最大 Lv{1}）。上限が最大のときは装備パーツに変わります。': 'A duplicate raises that item\'s upgrade cap by {0} (max Lv{1}). At the max cap it turns into gear parts.',
  '無料の回数は、毎日0時に戻ります。': 'Free pulls reset at midnight.', '{0} は出ません。': '{0}: not included.',
  'EQUIPMENT': 'EQUIPMENT',
  'ストーリーモード': 'Story mode', 'サバイバーモード': 'Survivor mode', '物語を進め、世界の謎を解き明かす。': 'Advance the story and uncover the secrets of the world.',
  '押し寄せる敵を撃退し、限界まで生き残る。': 'Repel the incoming enemies and survive to the limit.', 'ステージを選ぶ': 'Stages', '戻る': 'Back', '次': 'Next',
  '入手順': 'Newest', 'レア度順': 'Rarity', 'この種類の装備は、まだ持っていません。': 'No gear of this type yet.',
  'イベントバナー': 'Event banner', 'メインクエスト': 'Main quest', '1章': 'Ch.1', '続きは制作中': 'More coming soon',
  'お知らせ': 'News', 'ミッション': 'Missions', 'プレゼント': 'Gifts', 'ショップ': 'Shop', '{0}は準備中です': '{0}: coming soon',
  'ホーム': 'Home', '装備': 'Gear', '戦闘': 'Battle', 'ガチャ': 'Gacha', '整備室': 'Workshop',
  '倒したロボットから回収したパーツで、装備を組み立てる': 'Build gear from parts salvaged from the robots you destroyed', 'パーツ': 'Parts',
  '敵を倒すと落ちます。近づくと拾えます。': 'Enemies drop them. Get close to pick them up.', '組み立てる': 'Build',
  '今日の支給品を受け取る（無料）': "Collect today's supply (free)", '支給品は また明日': 'Next supply: tomorrow', '支給品のあとで、広告でもう1回': 'After the supply, watch an ad for one more', 'オプション': 'Options',
  'レオ': 'Leo', '市警察 警備課': 'City Police, Security Division', 'なし': 'None', '装備中': 'Equipped',
  '装備をタップすると、持っている装備から選べます。': 'Tap a slot to choose from your gear.',
  'すべて': 'All', '集めた装備 {0} / {1}': 'Collected {0} / {1}', '効果なし': 'No effect',
  '同じ装備をもう一度手に入れると、レベルが上がって効果が強くなります（最大 Lv{0}）。': 'Getting the same item again levels it up (max Lv{0}).',
  '外す': 'Remove', '装備する': 'Equip',
  'ストーリー': 'Story', '1章　終わりの通告': 'Chapter 1: The Final Notice', '制作中': 'Coming soon', '前のステージをクリア': 'Clear the previous stage', 'クリア済み': 'Cleared',
  'サバイバー': 'Survivor', '3分間、押し寄せる敵から生き残る': 'Survive 3 minutes of endless enemies',
  '倒した数に応じて装備パーツ。生き残るとボーナス。': 'Gear parts for kills, bonus for surviving.', '最高記録': 'Best', '出撃': 'Sortie',
  '装備ガチャ': 'Gear Gacha', '光刃・レーザー銃・外套・お守り': 'Blades, guns, coats, charms',
  '1日1回 無料で引く': 'Free pull (once a day)', '無料は また明日': 'Free pull: come back tomorrow',
  '広告を見て もう1回': 'Watch an ad for one more', '無料のあとで、広告でもう1回': 'After the free pull, watch an ad for one more', '広告の1回は また明日': 'Ad pull: come back tomorrow',
  '1回': '×1', '10回': '×10', '10回は SR以上が1つ確定。ダイヤはストーリーとサバイバーで手に入ります。': '×10 guarantees one SR or better. Earn diamonds in Story and Survivor.',
  '出る確率': 'Rates', '音と振動': 'Sound and vibration', '音量': 'Volume', '振動': 'Vibration', '言語': 'Language', 'データ': 'Data',
  '装備パーツ・クレジット・装備・クリアの記録を消して、最初からにします。': 'Erase gear parts, credits, gear and progress, and start over.', 'データを消す': 'Erase data',
  '本当に消しますか？ もとに戻せません。': 'Really erase? This cannot be undone.',
});
