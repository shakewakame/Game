// 書体：ロダン（読む文字すべて）とニューセザンヌ（タイトル・見出し）。どちらもフォントワークスの書体
// フォントのファイルは、ライセンスを取ってから promise/fonts/ に置き、下の FONT_FILES に書き足す
// ファイルがなくても、その端末に書体が入っていれば使う。どちらもなければ Noto Sans JP で表示する
// <head> の中で読む（ページと Canvas の両方が FONT_UI / FONT_TITLE を使う）

// 置いたファイルの一覧。例：{ family: 'Rodin', weight: 500, file: 'rodin-m.woff2' }
// 太さ：200 = EL、300 = L、500 = M、700 = DB（画面はほぼ L と EL で、細く無機質に見せる）
const FONT_FILES = [];

// 端末に入っているときの名前（フォントワークスの名前の付け方に合わせた。見つからなければ次へ進む）
const FONT_LOCAL = {
  Rodin: { 200: ['FOT-RodinPro-EL', 'FOT-ロダン Pro EL', 'FOT-Rodin Pro EL'], 300: ['FOT-RodinPro-L', 'FOT-ロダン Pro L', 'FOT-Rodin Pro L'], 500: ['FOT-RodinPro-M', 'FOT-ロダン Pro M', 'FOT-Rodin Pro M'], 700: ['FOT-RodinPro-DB', 'FOT-ロダン Pro DB', 'FOT-Rodin Pro DB'] },
  NewCezanne: { 300: ['FOT-NewCezannePro-L', 'FOT-ニューセザンヌ Pro L', 'FOT-NewCezanne Pro L'], 500: ['FOT-NewCezannePro-M', 'FOT-ニューセザンヌ Pro M', 'FOT-NewCezanne Pro M'], 700: ['FOT-NewCezannePro-DB', 'FOT-ニューセザンヌ Pro DB', 'FOT-NewCezanne Pro DB'] },
};
const FONT_UI = '"Rodin","Noto Sans JP","Hiragino Sans",sans-serif';
const FONT_TITLE = '"NewCezanne","Rodin","Noto Sans JP","Hiragino Sans",sans-serif';

(function fontFaces() {
  let css = '';
  for (const fam in FONT_LOCAL) for (const w in FONT_LOCAL[fam]) {
    const src = FONT_LOCAL[fam][w].map(n => `local("${n}")`);
    const f = FONT_FILES.find(x => x.family === fam && String(x.weight) === w);
    if (f) src.push(`url("fonts/${f.file}")`);
    css += `@font-face{font-family:"${fam}";font-weight:${w};font-display:swap;src:${src.join(',')}}\n`;
  }
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
})();
