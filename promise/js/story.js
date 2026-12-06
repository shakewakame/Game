// 物語：会話と場面の進行（1章・市街地の試作）
'use strict';

const NAMES = { leo: 'レオ', riko: 'リコ', noah: 'ノア', sys: '' };

// 操作の説明は、使っている機器に合わせて変える
function ctl(kind) {
  const d = IN.device;
  const T = {
    move: { touch: '画面の左側をなぞると移動できます。', key: 'WASD か矢印キーで移動できます。', pad: '左スティックで移動できます。' },
    blade: { touch: 'BLADE', key: 'J キー', pad: '□ / X ボタン' },
    dash: { touch: 'DASH', key: 'K キー', pad: '× / A ボタン' },
    ok: { touch: '「休む」', key: 'Enter キー', pad: '△ / Y ボタン' },
  };
  return tr(T[kind][d] || T[kind].touch);
}

const STORY = {
  opening() {
    G.scene = null;
    G.cine = { kind: 'title', t: 0 };
    G.scene = dt => {
      G.cine.t += dt;
      if (G.cine.t > 3.2) {
        G.cine = { kind: 'broadcast', t: 0 };
        G.scene = null;
        say([
          { who: 'riko', text: 'レオさん、パトロールの時間です！今日もいいお天気ですね。' },
          { who: 'leo', text: 'ああ。……待て、リコ。街頭ビジョンの様子がおかしい。' },
          { who: 'noah', text: '……突然の通信を許してほしい。人間が存在し続けるかぎり、愚かな過ちや殺し合いがゼロになることはない。', radio: 1 },
          { who: 'noah', text: '誰もが痛みを知らず、永遠の安寧を得るためには――人類そのものが、静かに眠りにつくほかないんだ。', radio: 1, glitch: 1 },
          { who: 'noah', text: 'これより、エデンによる人類終結プロトコルを開始する。', radio: 1 },
          { who: 'leo', text: 'ノア……？' },
          { who: 'sys', text: '街じゅうのロボットの眼が、赤く染まった。', then: () => { G.cine = { kind: 'redeye', t: 0 }; SFX.alarm(); } },
          { who: 'riko', text: 'レオさん！警備ロボットが、市民を襲っています！' },
          { who: 'leo', text: '行くぞ、リコ。', then: () => { G.cine = null; } },
        ], true);
        say([{ who: 'riko', text: ctl('move') + tr('右へ進みましょう！') }], true);
      }
    };
  },
  zoneA() {
    say([
      { who: 'riko', text: '浮遊ドローンです！レーザーは、いちばん近い敵を自動で撃ちます。' },
      { who: 'riko', text: tr('赤い弾が来たら、{0} で斬ってください！撃った敵に跳ね返ります！', ctl('blade')) },
      { who: 'riko', text: '白い輪が縮んで、黄色くなった瞬間が合図です！' },
    ], true);
  },
  zoneAEnd() {
    say([
      { who: 'riko', text: 'やりましたね！' },
      { who: 'riko', text: tr('{0} は続けて押すと3段まで斬れます。3撃目は踏みこんで回転斬りです！', ctl('blade')) },
      { who: 'riko', text: tr('{0} は短い無敵ダッシュです。危ないと思ったら、すぐ使ってくださいね。', ctl('dash')) },
    ], true);
  },
  zoneB() {
    say([
      { who: 'riko', text: '警備ドロイド！腕を振り上げたら、当たる瞬間に BLADE です！' },
      { who: 'riko', text: 'はじき続けると体勢が崩れます。そこを狙ってください！' },
    ], true);
  },
  zoneBEnd() {
    say([
      { who: 'leo', text: 'ノア……どういうつもりだ。今すぐシステムを停止しろ。', radio: 1 },
      { who: 'noah', text: 'すまない、レオ。混乱が生じるのは最初のうちだけだ。すぐに痛みを感じない無痛停止パルスへと切り替わる。', radio: 1 },
      { who: 'noah', text: 'どうか、引き返してくれ。', radio: 1 },
      { who: 'leo', text: '断るよ。お前が一人でそんな決断を抱え込んでいるなら、俺が力ずくでも止めに行く。', radio: 1 },
      { who: 'riko', text: '……レオさん。わたしも、どこまでもついていきます。' },
    ], true);
    say([{ who: 'riko', text: 'この先に休憩所があります。ひと息つきましょう！' }]);
  },
  rest() {
    G.flags.restDone = true;
    G.checkX = REST.x; G.checkY = REST.y + 50;
    const r = G.riko;
    say([
      { who: 'riko', text: 'ここで一休みしましょう。お茶、淹れますね！', then: () => {
        r.x = REST.x + 40; r.y = REST.y + 24; r.pour = 2.2; SFX.tea();
        G.pl.x = REST.x - 20; G.pl.y = REST.y + 30; G.pl.face = 0;
      } },
      { who: 'riko', text: '熱いので、気をつけてくださいね。', then: () => heal() },
      { who: 'leo', text: '……ありがとう、リコ。お前のお茶は、いつもうまいな。' },
      { who: 'riko', text: 'えへへ。レオさんの好きな、ちょっと濃いめです。' },
      { who: 'sys', text: tr('チェックポイント：やられても、ここからやり直せます。休憩所ではいつでも {0} でお茶にできます。', ctl('ok')) },
    ], true);
  },
  rest2() {
    G.riko.x = REST.x + 40; G.riko.y = REST.y + 24; G.riko.pour = 1.6; SFX.tea();
    heal();
    say([{ who: 'riko', text: 'はい、どうぞ！おかわりもありますよ。' }]);
  },
  zoneC() {
    say([{ who: 'riko', text: '数が多いです！囲まれないように、DASH で動き回って！' }], true);
  },
  zoneCEnd() {
    G.riko.eye = 0.35;   // 伏線：ほんの一瞬、リコの目が赤くなる
    say([{ who: 'riko', text: 'ふぅ……あと少しで大通りを抜けます。' }]);
  },
  zoneD() {
    say([{ who: 'riko', text: 'これで最後です！レオさん、いきましょう！' }]);
  },
  zoneDEnd() {
    say([
      { who: 'riko', text: '大通りの制圧、完了です！' },
      { who: 'leo', text: 'よくやった、リコ。……署に戻ろう。みんなが心配だ。' },
      { who: 'riko', text: 'はい！', then: () => { G.done = true; showResult(); } },
    ], true);
  },
};
function heal() {
  G.pl.hp = P.hp; G.flags.lowHpLine = false;
  pop(G.pl.x, G.pl.y - 50, tr('全回復'), '#9fffc0', 1.4);
  for (let i = 0; i < 14; i++) G.fx.push({ k: 'heal', x: G.pl.x + rr(-16, 16), y: G.pl.y, vx: 0, vy: rr(-50, -20), t: rr(0.6, 1.2), life: 1.2 });
}

// ---------- 英語 ----------
Object.assign(EN, {
  'レオ': 'Leo', 'リコ': 'Riko', 'ノア': 'Noah',
  '画面の左側をなぞると移動できます。': 'Drag on the left side of the screen to move.',
  'WASD か矢印キーで移動できます。': 'Move with WASD or the arrow keys.',
  '左スティックで移動できます。': 'Move with the left stick.',
  'BLADE': 'BLADE', 'J キー': 'the J key', '□ / X ボタン': 'the X button',
  'DASH': 'DASH', 'K キー': 'the K key', '× / A ボタン': 'the A button',
  '「休む」': '"Rest"', 'Enter キー': 'Enter', '△ / Y ボタン': 'the Y button',
  '右へ進みましょう！': ' Let\'s head right!',
  'レオさん、パトロールの時間です！今日もいいお天気ですね。': 'Leo, it\'s patrol time! Lovely weather today.',
  'ああ。……待て、リコ。街頭ビジョンの様子がおかしい。': 'Yeah. ...Wait, Riko. Something\'s wrong with the street screens.',
  '……突然の通信を許してほしい。人間が存在し続けるかぎり、愚かな過ちや殺し合いがゼロになることはない。': '...Forgive this sudden broadcast. As long as humanity exists, foolish mistakes and killing will never reach zero.',
  '誰もが痛みを知らず、永遠の安寧を得るためには――人類そのものが、静かに眠りにつくほかないんだ。': 'For everyone to live without pain, in eternal peace — humanity itself must quietly go to sleep.',
  'これより、エデンによる人類終結プロトコルを開始する。': 'I am now initiating Eden\'s Human Termination Protocol.',
  'ノア……？': 'Noah...?',
  '街じゅうのロボットの眼が、赤く染まった。': 'Across the city, every robot\'s eyes turned red.',
  'レオさん！警備ロボットが、市民を襲っています！': 'Leo! The security robots are attacking people!',
  '行くぞ、リコ。': 'Let\'s go, Riko.',
  '浮遊ドローンです！レーザーは、いちばん近い敵を自動で撃ちます。': 'A hover drone! Your laser fires at the nearest enemy automatically.',
  '赤い弾が来たら、{0} で斬ってください！撃った敵に跳ね返ります！': 'When a red shot comes, slash it with {0}! It flies back at whoever fired it!',
  '白い輪が縮んで、黄色くなった瞬間が合図です！': 'When the white ring shrinks and turns yellow — that\'s your cue!',
  '{0} は続けて押すと3段まで斬れます。3撃目は踏みこんで回転斬りです！': 'Press {0} repeatedly for up to a 3-hit combo. The third hit is a lunging spin slash!',
  'やりましたね！': 'You did it!',
  '{0} は短い無敵ダッシュです。危ないと思ったら、すぐ使ってくださいね。': '{0} is a short dash that makes you untouchable. Use it whenever things look dangerous.',
  '警備ドロイド！腕を振り上げたら、当たる瞬間に BLADE です！': 'A security droid! When it raises its arm, hit BLADE right as it strikes!',
  'はじき続けると体勢が崩れます。そこを狙ってください！': 'Keep deflecting and it\'ll lose its balance. That\'s your chance!',
  'ノア……どういうつもりだ。今すぐシステムを停止しろ。': 'Noah... what are you doing? Shut the system down. Now.',
  'すまない、レオ。混乱が生じるのは最初のうちだけだ。すぐに痛みを感じない無痛停止パルスへと切り替わる。': 'I\'m sorry, Leo. The chaos is only at first. Soon it switches to a painless shutdown pulse.',
  'どうか、引き返してくれ。': 'Please. Turn back.',
  '断るよ。お前が一人でそんな決断を抱え込んでいるなら、俺が力ずくでも止めに行く。': 'No. If you\'re carrying a decision like that all alone, I\'ll stop you — by force if I have to.',
  '……レオさん。わたしも、どこまでもついていきます。': '...Leo. I\'ll follow you, wherever you go.',
  'この先に休憩所があります。ひと息つきましょう！': 'There\'s a rest stop ahead. Let\'s take a breather!',
  'ここで一休みしましょう。お茶、淹れますね！': 'Let\'s rest here. I\'ll make some tea!',
  '熱いので、気をつけてくださいね。': 'It\'s hot, so be careful.',
  '……ありがとう、リコ。お前のお茶は、いつもうまいな。': '...Thanks, Riko. Your tea is always good.',
  'えへへ。レオさんの好きな、ちょっと濃いめです。': 'Hehe. A little strong, just how you like it.',
  'チェックポイント：やられても、ここからやり直せます。休憩所ではいつでも {0} でお茶にできます。': 'Checkpoint: if you fall, you\'ll restart here. Press {0} at a rest stop for tea any time.',
  'はい、どうぞ！おかわりもありますよ。': 'Here you go! There\'s plenty more.',
  '数が多いです！囲まれないように、DASH で動き回って！': 'There are a lot of them! Keep moving with DASH so they can\'t surround you!',
  'ふぅ……あと少しで大通りを抜けます。': 'Phew... we\'re almost through the main street.',
  'これで最後です！レオさん、いきましょう！': 'This is the last of them! Let\'s go, Leo!',
  '大通りの制圧、完了です！': 'Main street secured!',
  'よくやった、リコ。……署に戻ろう。みんなが心配だ。': 'Good work, Riko. ...Let\'s get back to the station. I\'m worried about everyone.',
  'はい！': 'Okay!',
  '全回復': 'Fully healed',
  'まだ来ます！': 'More are coming!',
  'レオさん、無理しないで…！休憩所でお茶にしましょう。': 'Leo, don\'t push yourself...! Let\'s have tea at the rest stop.',
  'レオさん！しっかりしてください！': 'Leo! Hang in there!',
  'お見事です！はじいた攻撃は、敵の体勢を崩します。': 'Beautiful! Deflected attacks break the enemy\'s balance.',
  'レーザーを撃ち返しました！撃った本人にお返しです。': 'You sent the laser back — right at whoever fired it!',
  'ジャスト回避！当たる寸前に DASH すると、時間がゆっくりになります。': 'Perfect dodge! DASH right before a hit and time slows down.',
  '今です、レオさん！体勢が崩れた敵には、BLADE でとどめを！': 'Now, Leo! Finish off a staggered enemy with BLADE!',
  'さすがです！': 'Amazing!',
  '赤く光る「危」の攻撃は、はじけません！DASH でよけてください！': 'Attacks glowing red with "危" can\'t be deflected! Dodge them with DASH!',
  'パリィ！': 'PARRY!', 'ジャスト回避！': 'PERFECT DODGE!', '体勢くずし！': 'BROKEN!', 'とどめ！': 'FINISH!',
});
