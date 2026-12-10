// エデンの解析：プレイヤーの直近の戦い方を数えて4つの型に分け、敵の構えを変える
// （設計書 5-2。game.js の edenEv / edenMod / edenBlocks から呼ばれる）
'use strict';

// 型と、それぞれへの敵の対策
const EDEN_TYPES = {
  evade: { name: '回避型', foe: '予測', foeLong: '避ける先を読んで撃つ', col: '#7fe8ff',
    mod: { keep: 1, speed: 1.25, lead: 1, burst: 0, heavy: 0, jitter: 0 } },
  parry: { name: '迎撃型', foe: '攻撃寄り', foeLong: 'はじけない攻撃と2連射', col: '#fff2a8',
    mod: { keep: 1, speed: 1, lead: 0, burst: 1, heavy: 0.35, jitter: 0.3 } },
  rush: { name: '突撃型', foe: '防御寄り', foeLong: '盾を構え、距離をとる', col: '#ffa07a',
    mod: { keep: 1.45, speed: 0.85, lead: 0, burst: 0, heavy: 0, jitter: 0, guard: 1 } },
  careful: { name: '慎重型', foe: '接近', foeLong: '距離を詰めてくる', col: '#9fffc0',
    mod: { keep: 0.5, speed: 1.5, lead: 0, burst: 0, heavy: 0, jitter: 0 } },
};
const EDEN_KEYS = ['evade', 'parry', 'rush', 'careful'];

// ---------- 調整用の数値（ここをいじれば判定の手ごたえが変わる） ----------
// 行動1回ごとの点数
const EDEN_W = { dash: ['evade', 1.2], just: ['evade', 1.2], parry: ['parry', 2.0], reflect: ['parry', 0.6], slash: ['rush', 0.55], finish: ['rush', 0.8] };
const EDEN_P = {
  half: 8,            // 点数が半分に減るまでの秒数（戦っているあいだだけ減る）
  near: 120, nearPerSec: 0.45,   // 敵の近くにいると、1秒ごとに突撃型の点数
  far: 230, farPerSec: 0.9,      // 離れて自動レーザーだけで戦うと、1秒ごとに慎重型の点数
  min: 4,             // これより少ないうちは「解析中」
  hold: 1.0,          // 同じ判定がこの秒数続いたら切りかえる
  gap: 3,             // 切りかえてから、次に切りかえられるまでの秒数
  unreadTop: 0.5, unreadGap: 0.15,   // 1位が50%未満で、2位との差が15%未満なら「解析不能」
};

const EDEN = {
  on: false, lock: false, mod: NO_EDEN, state: 'scan',
  reset() {
    this.sc = { evade: 0, parry: 0, rush: 0, careful: 0 };    // 直近の点数
    this.all = { evade: 0, parry: 0, rush: 0, careful: 0 };   // ステージ全体の合計（結果画面用）
    this.state = 'scan'; this.cand = 'scan'; this.candT = 0; this.changedAt = -99;
    this.mod = NO_EDEN; this.seen = new Set(); this.hits = 0; this.flashT = 0; this.unreadT = 0;
  },
  ev(k) {
    if (k === 'hit') { this.hits++; return; }
    const w = EDEN_W[k];
    if (w) this.add(w[0], w[1]);
  },
  add(k, v) { this.sc[k] += v; this.all[k] += v; },
  // 割合：{ tot, list: [{k, v, r}] 多い順 }
  shares(src = this.sc) {
    const tot = EDEN_KEYS.reduce((a, k) => a + src[k], 0);
    const list = EDEN_KEYS.map(k => ({ k, v: src[k], r: tot > 0 ? src[k] / tot : 0 })).sort((a, b) => b.v - a.v);
    return { tot, list };
  },
  fighting() { const p = G.pl; return G.zone >= 0 && !G.block && !G.scene && !p.dead && G.enemies.length > 0; },
  update(dt) {
    if (!this.on) return;
    this.flashT = Math.max(0, this.flashT - dt);
    const p = G.pl;
    if (this.fighting()) {
      const decay = Math.pow(0.5, dt / EDEN_P.half);
      for (const k of EDEN_KEYS) this.sc[k] *= decay;
      const e = nearestEnemy(p.x, p.y, 9999);
      if (e) {
        const d = dist(p, e) - e.r;
        if (d < EDEN_P.near) this.add('rush', EDEN_P.nearPerSec * dt);
        else if (d > EDEN_P.far && p.slash <= 0 && p.dash <= 0) this.add('careful', EDEN_P.farPerSec * dt);
      }
      if (this.state === 'unread') this.unreadT += dt;
    }
    // 判定
    const { tot, list } = this.shares();
    let cand;
    if (tot < EDEN_P.min) cand = this.state === 'scan' ? 'scan' : this.state;   // 一度読んだら、点数が減っても「解析中」には戻さない
    else if (list[0].r < EDEN_P.unreadTop && list[0].r - list[1].r < EDEN_P.unreadGap) cand = 'unread';
    else cand = list[0].k;
    if (cand !== this.cand) { this.cand = cand; this.candT = 0; } else this.candT += dt;
    if (cand !== this.state && this.candT >= EDEN_P.hold && G.t - this.changedAt >= EDEN_P.gap) this.setState(cand);
  },
  setState(s) {
    this.state = s; this.changedAt = G.t;
    const T = EDEN_TYPES[s];
    this.mod = T ? T.mod : NO_EDEN;
    const p = G.pl;
    if (T) {
      this.seen.add(s);
      this.flashT = 0.8;
      pop(p.x, p.y - 70, tr('エデン：解析完了 ― {0}', tr(T.name)), T.col, 1.8);
      for (const e of G.enemies) pop(e.x, e.y - (e.kind === 'drone' ? 70 : 100), tr(T.foe), '#ff6b7a', 1.4);
      SFX.alarm(); buzz(20);
    } else if (s === 'unread') {
      this.flashT = 0.8;
      pop(p.x, p.y - 70, tr('エデン：解析不能'), '#c9b6ff', 1.8);
      tone('sine', 900, 300, 0.4, 0.12);
    }
  },
  // 盾・解析ロック。kind：'hit'（ダメージ）| 'finish'（とどめ）
  blocks(e, ang, kind) {
    if (this.lock && this.state !== 'unread') {
      if (kind === 'hit') this.blockFx(e, tr('解析ロック'), '#c9b6ff');
      return true;
    }
    if (kind === 'finish' || e.kind !== 'droid' || e.broken > 0) return false;
    if (!this.guarding(e)) return false;
    // 正面から来た攻撃だけ防ぐ（背中は無防備）
    if (Math.abs(angDiff(e.face, ang + Math.PI)) > 1.3) return false;
    this.blockFx(e, tr('ガード'), '#9fd8ff');
    return true;
  },
  // 盾のドロイドは、迎撃型の相手にだけ盾を下ろして攻めてくる。ふつうのドロイドは、突撃型の相手に盾を構える
  guarding(e) {
    if (e.kind !== 'droid' || e.broken > 0) return false;
    return e.guard ? this.state !== 'parry' : !!this.mod.guard;
  },
  blockFx(e, text, col) {
    fxSpark(e.x, e.y - 30, 4, col);
    if ((e.blockPop || 0) < G.t) {
      e.blockPop = G.t + 0.7;
      pop(e.x, e.y - 90, text, col, 0.8);
      tone('square', 1500, 1300, 0.05, 0.05);
    }
  },
  // ---------- 描く（draw.js から、敵を描いたあとに呼ばれる） ----------
  drawWorld() {
    const T = EDEN_TYPES[this.state];
    for (const e of G.enemies) {
      if (e.spawnT > 0) continue;
      const top = e.kind === 'drone' ? e.y - 26 - Math.sin(e.bob) * 4 : e.y - 34;
      // 盾
      if (this.guarding(e)) {
        cx.save();
        cx.strokeStyle = 'rgba(160,220,255,.9)'; cx.lineWidth = 3; cx.shadowColor = '#7fd0ff'; cx.shadowBlur = 10;
        cx.fillStyle = 'rgba(120,200,255,.18)';
        cx.beginPath(); cx.ellipse(e.x, e.y - 30, 30, 34, 0, e.face - 1.1, e.face + 1.1); cx.stroke();
        cx.beginPath(); cx.moveTo(e.x, e.y - 30); cx.ellipse(e.x, e.y - 30, 30, 34, 0, e.face - 1.1, e.face + 1.1); cx.closePath(); cx.fill();
        cx.restore();
      } else if (e.guard && e.kind === 'droid' && e.broken <= 0) {
        // 下ろした盾（背中）
        cx.save(); cx.strokeStyle = 'rgba(160,220,255,.35)'; cx.lineWidth = 2;
        cx.beginPath(); cx.ellipse(e.x, e.y - 22, 16, 18, 0, e.face + Math.PI - 0.7, e.face + Math.PI + 0.7); cx.stroke(); cx.restore();
      }
      // 解析ロックの殻
      if (this.lock && this.state !== 'unread') {
        const a = 0.45 + 0.2 * Math.sin(G.t * 5 + e.x);
        cx.save(); cx.strokeStyle = `rgba(200,180,255,${a})`; cx.lineWidth = 2; cx.setLineDash([6, 5]);
        cx.beginPath();
        for (let i = 0; i <= 6; i++) { const t = i / 6 * Math.PI * 2 + G.t * 0.6; const px = e.x + Math.cos(t) * 30, py = top + Math.sin(t) * 30; i ? cx.lineTo(px, py) : cx.moveTo(px, py); }
        cx.stroke(); cx.restore();
      }
      // 敵の構え
      if (T) {
        cx.save(); cx.font = '900 11px "Hiragino Sans","Noto Sans JP",sans-serif'; cx.textAlign = 'center';
        cx.globalAlpha = 0.85; cx.lineWidth = 3; cx.strokeStyle = 'rgba(10,10,20,.8)';
        const y = e.kind === 'drone' ? top - 34 : e.y - 92;
        cx.strokeText(tr(T.foe), e.x, y); cx.fillStyle = '#ff8a96'; cx.fillText(tr(T.foe), e.x, y);
        cx.restore();
      }
    }
  },
  // ---------- 右上のメーター ----------
  hud() {
    const box = document.getElementById('eden');
    if (!box) return;
    box.hidden = !this.on;
    if (!this.on) return;
    const { tot } = this.shares();
    for (const k of EDEN_KEYS) {
      const r = tot > 0.5 ? this.sc[k] / tot : 0;
      document.getElementById('eb_' + k).style.width = Math.round(r * 100) + '%';
      document.getElementById('ep_' + k).textContent = tot > 0.5 ? Math.round(r * 100) + '%' : '';
    }
    const T = EDEN_TYPES[this.state];
    const st = document.getElementById('edenState');
    st.textContent = T ? tr(T.name) : this.state === 'unread' ? tr('解析不能') : tr('解析中…');
    st.style.color = T ? T.col : this.state === 'unread' ? '#c9b6ff' : '#9aa6bd';
    let foe = T ? tr('敵：{0}（{1}）', tr(T.foe), tr(T.foeLong)) : tr('敵：ふだんの動き');
    if (this.lock) foe = this.state === 'unread' ? tr('解析ロック：解除中！') : tr('解析ロック：有効');
    document.getElementById('edenFoe').textContent = foe;
    box.classList.toggle('flash', this.flashT > 0);
  },
};

Object.assign(EN, {
  '回避型': 'Evader', '迎撃型': 'Parrier', '突撃型': 'Striker', '慎重型': 'Sniper',
  '予測': 'PREDICT', '攻撃寄り': 'AGGRESSIVE', '防御寄り': 'DEFENSIVE', '接近': 'CLOSE IN',
  '避ける先を読んで撃つ': 'aims where you dodge', 'はじけない攻撃と2連射': 'unparryable hits, double shots',
  '盾を構え、距離をとる': 'shields up, keeps away', '距離を詰めてくる': 'closes the distance',
  'エデン：解析完了 ― {0}': 'EDEN: analysis complete — {0}', 'エデン：解析不能': 'EDEN: cannot read you',
  '解析ロック': 'ANALYSIS LOCK', 'ガード': 'GUARD', '解析不能': 'UNREADABLE', '解析中…': 'Analyzing…',
  '敵：{0}（{1}）': 'Enemies: {0} ({1})', '敵：ふだんの動き': 'Enemies: normal',
  '解析ロック：解除中！': 'Analysis lock: OFF!', '解析ロック：有効': 'Analysis lock: ON',
});
