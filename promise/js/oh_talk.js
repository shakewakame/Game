// 会話（ストーリー）：ステージの前後の会話シーンと、戦闘中の無線
// ・会話シーン：画面の下に二重線の枠。顔・名前・文字が1文字ずつ。タップで「文字を全部出す → 次へ」。右上の SKIP で飛ばせる
// ・オープニング：1-1 の前。全世界放送（ノアの声、途中に一瞬ノイズ）→ ドロイドの瞳が赤く染まる
// ・無線：戦闘中、画面の上に1行ずつ。操作は止めない（指で触れても邪魔にならない）
// ・一度見た会話は、次からは出さない（SAVE.seen）。もう一度見たいときは、アドレスに ?talk=1
// セリフを直すときは、下の TALK の ja を書きかえる（en は英語）
'use strict';
const TALK_FORCE = (() => { try { return new URLSearchParams(location.search).get('talk') === '1'; } catch (e) { return false; } })();
// who：leo レオ / riko リコ / noah ノア（放送・無線）/ narr 地の文 / sys 署からの無線
// fx：noise 声にノイズ / red 画面が赤く / redeye リコの目が一瞬赤く / bc 全世界放送の表示
const TALK = {
  '1-1': {
    before: [
      { who: 'narr', ja: '統合AI『エデン』が、この街のすべてを静かに支えていた。', en: 'EDEN, the integrated AI, quietly ran everything in this city.' },
      { who: 'narr', ja: '争いのない朝が、あたりまえになりはじめていた。', en: 'Peaceful mornings had begun to feel ordinary.' },
      { who: 'noah', fx: 'bc', ja: '……突然の通信を許してほしい。', en: '...Forgive this sudden broadcast.' },
      { who: 'noah', fx: 'bc', ja: '人間が存在し続けるかぎり、愚かな過ちや殺し合いが、ゼロになることはない。', en: 'As long as humanity exists, its foolish mistakes and killing will never reach zero.' },
      { who: 'noah', fx: 'bc noise', ja: '誰もが痛みを知らず、永遠の安寧を得るためには――', en: 'For everyone to know no pain, and to find eternal peace—' },
      { who: 'noah', fx: 'bc', ja: '人類そのものが、静かに眠りにつくほかないんだ。', en: 'humanity itself must quietly fall asleep.' },
      { who: 'noah', fx: 'bc', ja: 'これより、エデンによる人類終結プロトコルを開始する。', en: 'I now begin EDEN\'s Human Termination Protocol.' },
      { who: 'narr', fx: 'red', ja: 'その直後。街じゅうの警備ドロイドの瞳が、赤く染まった。', en: 'A moment later, every security droid in the city turned its eyes red.' },
      { who: 'leo', ja: '……ノア？', en: '...Noah?' },
      { who: 'riko', ja: 'レオさん！ 大通りのドロイドが、市民のほうへ……！', en: 'Leo! The droids on the main street are heading for the people...!' },
      { who: 'leo', ja: '行くぞ、リコ。', en: 'Let\'s go, Riko.' },
      { who: 'riko', ja: 'はい！ 指を置いて、なぞった方へ動けます。攻撃は、近づけば自動ですよ。', en: 'Right! Touch and slide to move. You attack automatically when you get close.' },
      { who: 'riko', ja: 'まずは市民を逃がしましょう。わたし、後ろからついていきます！', en: 'Let\'s get the people out first. I\'ll follow right behind you!' },
    ],
    radio: [
      { t: 28, who: 'leo', ja: 'ノア……どういうつもりだ。今すぐシステムを停止しろ。', en: 'Noah... what are you doing? Shut the system down, now.' },
      { t: 37, who: 'noah', ja: 'すまない、レオ。混乱が生じるのは、最初のうちだけだ。', en: 'I\'m sorry, Leo. The chaos will only last a little while.' },
      { t: 46, who: 'noah', ja: 'すぐに、痛みを感じない無痛停止パルスへ切り替わる。どうか、引き返してくれ。', en: 'Soon it will switch to a painless stasis pulse. Please, turn back.' },
      { t: 57, who: 'leo', ja: '断るよ。お前が一人で抱え込んでいるなら――力ずくでも、止めに行く。', en: 'No. If you\'re carrying this alone, I\'ll stop you—even by force.' },
    ],
  },
  '1-2': {
    before: [
      { who: 'riko', ja: 'レオさん、レーザー銃も使ってくださいね。画面を2回トンとたたくと、持ちかえられます。', en: 'Leo, use your laser gun too. Double tap the screen to switch.' },
      { who: 'leo', ja: '遠くはレーザー、近くはブレードか。', en: 'Laser for range, blade up close.' },
      { who: 'riko', ja: 'さすがです！ ……わたし、ちょっとだけ自慢の相棒です。', en: 'Exactly! ...I\'m a pretty proud partner, you know.' },
    ],
  },
  '1-3': {
    before: [
      { who: 'riko', ja: '敵の目が光ったら、攻撃の合図です。', en: 'When an enemy\'s eyes flash, it\'s about to attack.' },
      { who: 'riko', ja: '当たる直前に、指をはらってください。ぎりぎりで避けると……時間が、止まったみたいになります。', en: 'Flick right before it hits. Dodge at the last moment and... time seems to stop.' },
      { who: 'riko', ja: '止まっているあいだに、画面をたたいて反撃です！ 何回たたけるかは、武器しだいですよ。', en: 'While it\'s still, tap to strike back! How many strikes you get depends on your weapon.' },
      { who: 'leo', ja: '……詳しいな。', en: '...You know a lot.' },
      { who: 'riko', ja: 'レオさんの戦い方、ずっと見てますから。', en: 'I\'ve always been watching how you fight.' },
    ],
  },
  '1-4': {
    before: [
      { who: 'narr', ja: '交差点の手前。壊れたベンチのそばで、少しだけ休む。', en: 'Just before the crossing, they rest by a broken bench.' },
      { who: 'riko', ja: 'お茶、淹れました。いつもの、ぬるめです。', en: 'I made tea. Lukewarm, like always.' },
      { who: 'leo', ja: '……ありがとう。リコのお茶は、落ちつくな。', en: '...Thanks. Your tea always calms me down.' },
      { who: 'riko', ja: 'えへへ。毎日淹れてますから、上手にもなります。', en: 'Hehe. I make it every day, so I\'ve gotten good.' },
      { who: 'leo', ja: 'ノアも、昔はよく飲んでた。', en: 'Noah used to drink it a lot, too.' },
      { who: 'riko', ja: '……ノアさん、どうしちゃったんでしょう。', en: '...What happened to Noah?' },
      { who: 'leo', ja: 'わからない。だから、会って聞く。', en: 'I don\'t know. So I\'ll find him and ask.' },
    ],
  },
  '1-5': {
    before: [
      { who: 'riko', ja: 'レオさん、地面がゆれて……！', en: 'Leo, the ground is shaking...!' },
      { who: 'narr', ja: '白い装甲の、巨大な警備メカ。ひび割れた仮面の奥で、一つ目が赤く灯る。', en: 'A giant security mech in white armor. Behind its cracked mask, a single eye glows red.' },
      { who: 'riko', ja: 'あの突進のあと、止まったときが狙い目です！', en: 'After it charges, hit it while it\'s stopped!' },
      { who: 'leo', ja: '下がってろ、リコ。', en: 'Stay back, Riko.' },
    ],
    after: [
      { who: 'narr', ja: '警備メカが、静かに崩れ落ちた。', en: 'The security mech quietly collapsed.' },
      { who: 'sys', ja: '――こちら中央警察署。署内のロボットが暴走、応援を……', en: '—This is Central Police Station. Our robots have gone rogue, requesting backup...' },
      { who: 'leo', ja: '署が……！ 戻るぞ、リコ。', en: 'The station...! We\'re going back, Riko.' },
      { who: 'riko', ja: 'はい、レオさん。', en: 'Yes, Leo.' },
      { who: 'riko', fx: 'redeye', ja: '……', en: '...' },
    ],
  },
};
const TALK_WHO = {
  leo: { name: 'レオ', en: 'LEO' }, riko: { name: 'リコ', en: 'RIKO' }, noah: { name: 'ノア', en: 'NOAH' },
  sys: { name: '中央警察署', en: 'CENTRAL POLICE' }, narr: { name: '', en: '' },
};
const tline = l => (LANG === 'en' && l.en) ? l.en : l.ja;
const tname = w => (LANG === 'en' ? TALK_WHO[w].en : TALK_WHO[w].name);

// ---------- 顔 ----------
// レオ：設定画の正面の顔を切り抜いて使う（あとで表情つきの絵に差しかえる）
// リコ：丸い白い頭と青いカメラアイ（絵ができるまでの仮）。ノア：放送の波形。署：無線の紋章
function talkFace(who) {
  if (who === 'leo') return '<div class="tkLeo"></div>';
  if (who === 'riko') return `<svg viewBox="0 0 64 64" class="tkRiko"><path d="M32 6v7" stroke="#cfd6e4" stroke-width="1.5"/><circle cx="32" cy="5" r="2" fill="#6fd8ff"/>
    <ellipse cx="32" cy="36" rx="22" ry="20" fill="#eef1f6"/><ellipse cx="32" cy="38" rx="15" ry="11" fill="#1a1d25"/>
    <circle class="eye" cx="32" cy="38" r="5.5" fill="#6fd8ff"/><circle cx="34" cy="36" r="1.6" fill="#fff"/></svg>`;
  if (who === 'noah') return `<svg viewBox="0 0 64 64" class="tkWave">${[0, 1, 2, 3, 4, 5, 6].map(i => `<rect x="${8 + i * 7.5}" y="22" width="3" height="20" rx="1.5" style="animation-delay:${(i * 0.11).toFixed(2)}s"/>`).join('')}</svg>`;
  if (who === 'sys') return `<svg viewBox="0 0 64 64" class="tkSys"><path d="M32 14l14 18-14 18-14-18z" fill="none" stroke="#cfd6e4" stroke-width="1.2"/><path d="M22 24a14 14 0 0 1 20 0M18 20a20 20 0 0 1 28 0" fill="none" stroke="#6fd8ff" stroke-width="1.2"/><circle cx="32" cy="32" r="2.5" fill="#6fd8ff"/></svg>`;
  return '';
}

// ---------- 会話シーン ----------
const TK = { on: false, lines: null, i: 0, shown: 0, done: null, raf: 0, last: 0, el: null };
function talkEl() {
  if (TK.el) return TK.el;
  const d = document.createElement('div'); d.id = 'talk'; d.hidden = true;
  d.innerHTML = `<div class="tkBg"></div><div class="tkRed"></div>
    <div class="tkBc"><i></i>LIVE<span>${LANG === 'en' ? 'WORLDWIDE BROADCAST' : '全世界放送'}</span></div>
    <div class="tkBox frame"><div class="tkFace"></div><div class="tkMain"><b class="tkName"></b><p class="tkText"></p></div><i class="tkNext"></i></div>
    <button class="fb tkSkip">SKIP</button>`;
  document.body.appendChild(d);
  d.addEventListener('pointerdown', e => { if (e.target.closest('.tkSkip')) return; e.preventDefault(); talkTap(); });
  d.querySelector('.tkSkip').addEventListener('click', e => { e.stopPropagation(); talkEnd(); });
  return (TK.el = d);
}
// 会話を流す。終わったら done を呼ぶ
function talkScene(lines, done) {
  const d = talkEl();
  Object.assign(TK, { on: true, lines, i: -1, done });
  d.hidden = false; d.classList.remove('show', 'bc'); void d.offsetWidth; d.classList.add('show');
  try { unlockAudio(); applyVolume(); } catch (e) { }
  setTimeout(talkNext, 450);   // 暗くなってから、最初の一言
  cancelAnimationFrame(TK.raf); TK.last = performance.now(); TK.raf = requestAnimationFrame(talkTick);
}
function talkNext() {
  const d = TK.el; TK.i++;
  if (TK.i >= TK.lines.length) { talkEnd(); return; }
  const l = TK.lines[TK.i], fx = l.fx || '', box = d.querySelector('.tkBox');
  d.classList.toggle('bc', fx.includes('bc'));
  d.classList.toggle('narr', l.who === 'narr');
  box.querySelector('.tkFace').innerHTML = talkFace(l.who);
  box.querySelector('.tkName').textContent = tname(l.who);
  box.classList.toggle('noise', fx.includes('noise'));
  box.classList.remove('in'); void box.offsetWidth; box.classList.add('in');
  TK.text = tline(l); TK.shown = 0; box.querySelector('.tkText').textContent = '';
  d.classList.remove('wait');
  if (fx.includes('red')) { const r = d.querySelector('.tkRed'); r.classList.remove('on'); void r.offsetWidth; r.classList.add('on'); try { tone('sawtooth', 110, 70, 0.9, 0.08); noise(0.6, 0.08, 400, 1); } catch (e) { } }
  if (fx.includes('noise')) try { noise(0.35, 0.12, 3200, 0.7, 0.4); tone('square', 60, 58, 0.3, 0.03, 0.4); } catch (e) { }
  if (fx.includes('redeye')) setTimeout(() => { const e = box.querySelector('.tkRiko .eye'); if (e) { e.style.fill = '#ff2240'; setTimeout(() => { e.style.fill = ''; }, 260); } }, 700);
  try { tone('sine', 1320, 1320, 0.04, 0.025); } catch (e) { }
}
function talkTick(now) {
  if (!TK.on) return;
  const dt = Math.min(0.1, (now - TK.last) / 1000); TK.last = now;
  if (TK.text && TK.shown < TK.text.length) {
    TK.shown = Math.min(TK.text.length, TK.shown + dt * (LANG === 'en' ? 48 : 24));
    TK.el.querySelector('.tkText').textContent = TK.text.slice(0, Math.floor(TK.shown));
    if (TK.shown >= TK.text.length) TK.el.classList.add('wait');
  }
  TK.raf = requestAnimationFrame(talkTick);
}
function talkTap() {
  if (!TK.on || TK.i < 0) return;
  if (TK.shown < TK.text.length) { TK.shown = TK.text.length; TK.el.querySelector('.tkText').textContent = TK.text; TK.el.classList.add('wait'); return; }
  talkNext();
}
function talkEnd() {
  if (!TK.on) return;
  TK.on = false; cancelAnimationFrame(TK.raf);
  const d = TK.el, done = TK.done; TK.done = null;
  d.classList.remove('show');
  setTimeout(() => { d.hidden = true; done && done(); }, 500);
}
const seenKey = (run, k) => run.stage.id + ':' + k;
function talkWant(run, k) {
  if (!run || run.kind !== 'stage' || !run.stage) return null;
  const sc = TALK[run.stage.id] && TALK[run.stage.id][k];
  if (!sc || (!TALK_FORCE && SAVE.seen && SAVE.seen[seenKey(run, k)])) return null;
  return sc;
}
function talkMark(run, k) { SAVE.seen = SAVE.seen || {}; SAVE.seen[seenKey(run, k)] = 1; try { saveGame(); } catch (e) { } }
// ステージの前：見ていない会話があれば流して、終わったら cont（出撃の続き）。流したら true
function talkBefore(run, cont) {
  const sc = talkWant(run, 'before'); if (!sc || TK.on) return false;
  talkMark(run, 'before'); talkScene(sc, cont); return true;
}
// ステージをクリアしたあと（結果の前）
function talkAfter(run, cont) {
  if (!H || H.over !== 'clear') return false;
  const sc = talkWant(run, 'after'); if (!sc || TK.on) return false;
  talkMark(run, 'after'); talkScene(sc, cont); return true;
}

// ---------- 戦闘中の無線 ----------
const RD = { q: [], cur: null, t: 0, el: null, run: null, idx: 0 };
function radioEl() {
  if (RD.el) return RD.el;
  const d = document.createElement('div'); d.id = 'radio'; d.className = 'frame';
  d.innerHTML = '<div class="rdFace"></div><div><b class="rdName"></b><p class="rdText"></p></div>';
  document.body.appendChild(d); return (RD.el = d);
}
function radioTick() {
  requestAnimationFrame(radioTick);
  const run = H && H.run, playing = window.ohRunning && ohRunning() && !H.over;
  if (!run || run !== RD.run) { RD.run = run; RD.idx = 0; RD.cur = null; if (RD.el) RD.el.classList.remove('on'); }
  if (!playing || !run || run.kind !== 'stage') { if (RD.el && RD.cur && H && H.over) RD.el.classList.remove('on'); return; }
  const list = TALK[run.stage.id] && TALK[run.stage.id].radio;
  if (!list || (SAVE.cleared[run.stage.id] && !TALK_FORCE)) return;   // 無線は、はじめて遊ぶときだけ
  const now = performance.now() / 1000;
  if (RD.cur && now > RD.t) { RD.cur = null; RD.el.classList.remove('on'); }
  if (!RD.cur && RD.idx < list.length && H.t >= list[RD.idx].t) {
    const l = list[RD.idx++], d = radioEl(), tx = tline(l);
    d.querySelector('.rdFace').innerHTML = talkFace(l.who); d.querySelector('.rdName').textContent = tname(l.who);
    d.querySelector('.rdText').textContent = tx;
    d.classList.remove('on'); void d.offsetWidth; d.classList.add('on');
    RD.cur = l; RD.t = now + 2.2 + tx.length * (LANG === 'en' ? 0.035 : 0.075);
    try { noise(0.08, 0.05, 2400, 1); tone('sine', 900, 900, 0.05, 0.03); } catch (e) { }
  }
}
requestAnimationFrame(radioTick);
