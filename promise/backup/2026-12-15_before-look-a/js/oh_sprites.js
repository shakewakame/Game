// キャラの画像（2.5D の絵）を読む仕組み
// 画像AIで作った絵を art/sprites/<名前>/<向き>.png に置き、下の SPRITE_FILES に書き足すと、その絵で描く
// 書いていない絵は、いままでどおりコードで描く（oh_draw3.js の leoProc などを使う）
//
// 向き：f＝正面、fs＝ななめ前、s＝横、bs＝ななめ後ろ、b＝後ろ
// fs・s・bs は「画面の右を向いた絵」を用意する。左向きは左右反転して使う
// 絵の決まり：背景は透明、足もとが絵の下のまん中、カメラは斜め上から（約55度）、どの向きも同じ大きさ

// 置いた絵の一覧。例：'leo/f', 'leo/fs', 'leo/s', 'leo/bs', 'leo/b'
const SPRITE_FILES = [];

// 絵の大きさ：h＝ゲーム内の高さ（絵の縦がこの高さになる）（目の光はコードで決めた高さに出す：ドローン32、ドロイド64）
const SPRITE_INFO = {
  leo: { h: 50 },
  drone: { h: 40 },
  droid: { h: 72 },
};

const SPR = {};
(function sprLoad() {
  for (const f of SPRITE_FILES) {
    const [name, dir] = f.split('/'), img = new Image();
    img.onload = () => { (SPR[name] = SPR[name] || {})[dir] = img; };
    img.src = `art/sprites/${f}.png`;
  }
})();

// 向いている方向（ゲーム内の角度）→ 絵の向きと、左右反転するか
// ゲーム内の +y は画面の手前（カメラの方）
function sprDir(face) {
  const fx = Math.cos(face), fy = Math.sin(face);
  const a = Math.abs(Math.atan2(fx, fy)) * 180 / Math.PI;   // 0＝正面、180＝後ろ
  const dir = a < 22.5 ? 'f' : a < 67.5 ? 'fs' : a < 112.5 ? 's' : a < 157.5 ? 'bs' : 'b';
  return { dir, flip: fx < 0 && dir !== 'f' && dir !== 'b' };
}

// 描けたら true。o は { x, y, z?, hurt?, bob? }
function sprDraw(c, name, o, face) {
  const set = SPR[name]; if (!set) return false;
  const { dir, flip } = sprDir(face), img = set[dir] || set.f; if (!img) return false;
  const info = SPRITE_INFO[name] || { h: 50 }, q = P3(o.x, o.y, o.z || 0);
  const h = info.h * q.s, w = h * img.width / img.height;
  const sq = 1 + Math.sin((o.bob || 0) * 2) * 0.03;   // 呼吸のような伸び縮み
  c.save(); c.translate(q.x, q.y);
  if (flip) c.scale(-1, 1);
  c.scale(1 / sq, sq);
  if (o.hurt > 0) c.filter = 'brightness(2.2)';   // 当たったら白く光る
  c.drawImage(img, -w / 2, -h, w, h);
  c.restore();
  return true;
}
