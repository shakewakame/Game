// 共通の道具：翻訳・乱数・入力・音
'use strict';

// ---------- 翻訳 ----------
const LANG = (new URLSearchParams(location.search).get('lang') ||
  (navigator.language || 'ja')).toLowerCase().startsWith('ja') ? 'ja' : 'en';
const EN = {};           // 日本語 → 英語。各ファイルで EN に足していく
function tr(s, ...a) {
  let t = LANG === 'en' && EN[s] ? EN[s] : s;
  return t.replace(/\{(\d)\}/g, (_, i) => a[i]);
}

// ---------- 乱数（種を指定できる） ----------
function makeRng(seed) {
  let x = seed >>> 0 || 1;
  return () => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x / 4294967296; };
}
let rnd = makeRng(Date.now());
const rr = (a, b) => a + (b - a) * rnd();

// ---------- 数学 ----------
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const angTo = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; }

// ---------- 入力 ----------
// 移動は IN.mx, IN.my（-1〜1）。ボタンは「押した瞬間」を IN.blade などで1フレームだけ true にする
const IN = { mx: 0, my: 0, blade: false, dash: false, ok: false, device: 'touch' };
const keys = {};
const pressed = { blade: 0, dash: 0, ok: 0 };
const KEYMAP = {
  KeyJ: 'blade', KeyZ: 'blade',
  KeyK: 'dash', KeyX: 'dash', Space: 'dash', ShiftLeft: 'dash',
  Enter: 'ok', KeyE: 'ok'
};
addEventListener('keydown', e => {
  if (e.repeat) return;
  keys[e.code] = true; IN.device = 'key';
  if (KEYMAP[e.code]) { pressed[KEYMAP[e.code]] = 1; e.preventDefault(); }
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });

// タッチ：左半分のどこでもスティック、右側にボタン
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const touchBtns = [];   // {name, el}
function bindTouchButton(el, name) {
  touchBtns.push({ name, el });
  const down = e => { e.preventDefault(); pressed[name] = 1; IN.device = 'touch'; el.classList.add('on'); unlockAudio(); };
  const up = e => { e.preventDefault(); el.classList.remove('on'); };
  el.addEventListener('pointerdown', down);
  el.addEventListener('pointerup', up);
  el.addEventListener('pointercancel', up);
  el.addEventListener('pointerleave', up);
}
function bindStick(zone, knobBase, knob) {
  const R = 56;
  zone.addEventListener('pointerdown', e => {
    if (stick.id !== null) return;
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = 0; stick.y = 0;
    IN.device = 'touch'; unlockAudio();
    knobBase.style.left = e.clientX + 'px'; knobBase.style.top = e.clientY + 'px';
    knobBase.hidden = false; knob.style.transform = 'translate(-50%,-50%)';
    zone.setPointerCapture(e.pointerId);
  });
  zone.addEventListener('pointermove', e => {
    if (e.pointerId !== stick.id) return;
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    stick.x = dx / R; stick.y = dy / R;
    knob.style.transform = `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px))`;
  });
  const end = e => {
    if (e.pointerId !== stick.id) return;
    stick.id = null; stick.x = stick.y = 0; knobBase.hidden = true;
  };
  zone.addEventListener('pointerup', end);
  zone.addEventListener('pointercancel', end);
}

let padPrev = [];
function pollInput() {
  let mx = 0, my = 0;
  if (keys.KeyA || keys.ArrowLeft) mx -= 1;
  if (keys.KeyD || keys.ArrowRight) mx += 1;
  if (keys.KeyW || keys.ArrowUp) my -= 1;
  if (keys.KeyS || keys.ArrowDown) my += 1;
  if (stick.id !== null) { mx = stick.x; my = stick.y; }
  // ゲームパッド：左スティック、□/X=BLADE、×/A=DASH、○/B=DASH、△/Y=決定
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  for (const p of pads) {
    if (!p) continue;
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    if (Math.hypot(ax, ay) > 0.2) { mx = ax; my = ay; IN.device = 'pad'; }
    const b = i => p.buttons[i] && p.buttons[i].pressed;
    if (b(14)) mx = -1; if (b(15)) mx = 1; if (b(12)) my = -1; if (b(13)) my = 1;
    const map = { 2: 'blade', 5: 'blade', 0: 'dash', 1: 'dash', 4: 'dash', 3: 'ok', 9: 'ok' };
    for (const i in map) if (b(i) && !padPrev[i]) { pressed[map[i]] = 1; IN.device = 'pad'; }
    padPrev = p.buttons.map(x => x.pressed);
    break;
  }
  const m = Math.hypot(mx, my);
  if (m > 1) { mx /= m; my /= m; }
  IN.mx = mx; IN.my = my;
  IN.blade = !!pressed.blade; IN.dash = !!pressed.dash; IN.ok = !!pressed.ok;
  pressed.blade = pressed.dash = pressed.ok = 0;
}

// ---------- 音（WebAudio で合成） ----------
let AC = null, master = null;
function unlockAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = 0.5; master.connect(AC.destination);
    // 低い持続音（街のうなり）は耳が疲れるので鳴らさない。戻すときは startAmbience() を呼ぶ
  } catch (e) { AC = null; }
}
function tone(type, f0, f1, dur, vol = 0.3, delay = 0) {
  if (!AC) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur, vol = 0.3, freq = 2000, q = 1, delay = 0) {
  if (!AC) return;
  const t = AC.currentTime + delay;
  const len = Math.floor(AC.sampleRate * dur);
  const buf = AC.createBuffer(1, len, AC.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const s = AC.createBufferSource(); s.buffer = buf;
  const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  const g = AC.createGain(); g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}
const SFX = {
  laser() { tone('square', 1400, 700, 0.05, 0.04); },
  slash(i = 0) { noise(0.12, 0.25, 2600 + i * 900, 0.8); },
  spin() { noise(0.25, 0.35, 1800, 0.6); tone('triangle', 500, 1400, 0.2, 0.08); },
  hit() { noise(0.08, 0.3, 900, 1); tone('square', 220, 90, 0.08, 0.12); },
  parry() { tone('triangle', 2400, 1800, 0.35, 0.35); tone('sine', 3600, 3000, 0.25, 0.2); noise(0.06, 0.4, 6000, 2); },
  dash() { noise(0.18, 0.18, 1200, 0.5); },
  just() { tone('sine', 300, 1200, 0.35, 0.2); },
  hurt() { tone('sawtooth', 300, 60, 0.25, 0.25); noise(0.15, 0.3, 500, 1); },
  charge() { tone('sawtooth', 200, 900, 0.5, 0.06); },
  shot() { tone('sawtooth', 900, 300, 0.15, 0.1); },
  brk() { tone('square', 160, 40, 0.5, 0.3); noise(0.4, 0.4, 400, 0.7); },
  finish() { noise(0.5, 0.5, 2500, 0.6); tone('triangle', 1800, 200, 0.6, 0.3); },
  boom() { noise(0.6, 0.5, 300, 0.6); tone('sine', 120, 30, 0.6, 0.4); },
  talk() { tone('square', 880 + Math.random() * 200, 880, 0.03, 0.03); },
  rikoTalk() { tone('sine', 1300 + Math.random() * 300, 1500, 0.04, 0.05); },
  tea() { noise(0.9, 0.08, 1800, 0.4); tone('sine', 660, 990, 0.25, 0.1, 0.5); tone('sine', 990, 1320, 0.3, 0.1, 0.7); },
  alarm() { tone('square', 700, 700, 0.12, 0.08); tone('square', 520, 520, 0.12, 0.08, 0.15); },
};
function startAmbience() {
  // 遠くの街のうなり（低い持続音）
  const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain(), f = AC.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = 55; o2.type = 'sawtooth'; o2.frequency.value = 55.6;
  f.type = 'lowpass'; f.frequency.value = 180; g.gain.value = 0.05;
  o.connect(f); o2.connect(f); f.connect(g); g.connect(master); o.start(); o2.start();
}
function buzz(ms) { try { navigator.vibrate && navigator.vibrate(ms); } catch (e) { } }
