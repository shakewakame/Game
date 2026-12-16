# レオの顔の絵（テクスチャ）を作るスクリプト。普通の Python + Pillow で動く
#   python3 leo_face_tex.py  →  leo_face.png（1024×1024）
# 絵は頭を真正面から見た図。横 -1〜1、縦 -1〜1 が頭の球（半径 R）にあたる
# 肌の色で塗りつぶし、目・眉・口・ほっぺだけを描く（頭の後ろは髪で隠れる）
from PIL import Image, ImageDraw, ImageFilter
import math, os

S = 2048           # 描くときの大きさ（あとで半分に縮めて、ふちをなめらかにする）
SKIN = (252, 226, 208)

def X(u): return (u + 1) / 2 * S          # -1〜1 → 画素
def Y(v): return (1 - (v + 1) / 2) * S    # 上が +1

img = Image.new('RGBA', (S, S), SKIN + (255,))
d = ImageDraw.Draw(img)

def ell(cx, cy, rx, ry, fill, layer=None):
    (layer or d).ellipse([X(cx - rx), Y(cy + ry), X(cx + rx), Y(cy - ry)], fill=fill)

# ---- ほっぺの赤み（ぼかす） ----
blush = Image.new('RGBA', (S, S), (0, 0, 0, 0))
bd = ImageDraw.Draw(blush)
for s in (1, -1):
    ell(s * 0.55, -0.52, 0.15, 0.075, (240, 160, 155, 85), bd)
blush = blush.filter(ImageFilter.GaussianBlur(S * 0.018))
img.alpha_composite(blush)
d = ImageDraw.Draw(img)

# ---- 目 ----
EY, EW, EH = -0.24, 0.205, 0.235   # 目の中心の高さ・横の半径・縦の半径
for s in (1, -1):
    cx = s * 0.40
    # 白目（ほとんど見えない）
    ell(cx, EY, EW, EH, (255, 255, 255, 255))
    # 黒目：上が濃く、下が明るい紺
    iris = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    idr = ImageDraw.Draw(iris)
    n = 40
    for i in range(n):
        t = i / (n - 1)
        c = (int(24 + 52 * t), int(28 + 62 * t), int(44 + 80 * t), 255)
        top = EY + EH * 0.95 - t * EH * 1.9
        idr.rectangle([X(cx - EW), Y(top), X(cx + EW), Y(top - EH * 1.9 / n) + 2], fill=c)
    mask = Image.new('L', (S, S), 0)
    ImageDraw.Draw(mask).ellipse([X(cx - EW * 0.93), Y(EY + EH * 0.98), X(cx + EW * 0.93), Y(EY - EH * 0.96)], fill=255)
    img.paste(iris, (0, 0), mask)
    d = ImageDraw.Draw(img)
    # 瞳孔
    ell(cx, EY + 0.02, EW * 0.45, EH * 0.42, (16, 18, 32, 255))
    # 下の方の明るい反射（ぼんやり）
    ell(cx, EY - EH * 0.55, EW * 0.55, EH * 0.22, (110, 135, 175, 110))
    # 上まつげ：太い弧
    lw = int(S * 0.022)
    d.arc([X(cx - EW * 1.08), Y(EY + EH * 1.05), X(cx + EW * 1.08), Y(EY - EH * 0.95)], 192, 348,
          fill=(22, 22, 30, 255), width=lw)
    # 目じりの小さなはね
    ox = cx + s * EW * 1.0
    d.line([X(ox), Y(EY + EH * 0.45), X(ox + s * 0.035), Y(EY + EH * 0.55)], fill=(22, 22, 30, 255), width=int(lw * 0.7))
    # 下まつげ：細い線
    d.arc([X(cx - EW * 0.8), Y(EY + EH * 0.6), X(cx + EW * 0.8), Y(EY - EH * 1.02)], 55, 125,
          fill=(90, 70, 70, 255), width=int(S * 0.004))
    # ハイライト：大きいのを上に、小さいのを下に
    ell(cx - s * EW * 0.32, EY + EH * 0.42, EW * 0.26, EH * 0.2, (255, 255, 255, 255))
    ell(cx + s * EW * 0.38, EY - EH * 0.38, EW * 0.11, EH * 0.08, (255, 255, 255, 235))
    # 眉（前髪に少し隠れる位置）
    d.arc([X(cx - EW * 0.9), Y(EY + EH * 2.05), X(cx + EW * 0.9), Y(EY + EH * 1.35)], 215, 325,
          fill=(60, 50, 50, 255), width=int(S * 0.006))

# ---- 口：小さく、少しだけ微笑む ----
d.arc([X(-0.06), Y(-0.56), X(0.06), Y(-0.62)], 20, 160, fill=(170, 100, 95, 255), width=int(S * 0.005))
# ---- 鼻：ほんの小さな影 ----
ell(0.0, -0.46, 0.012, 0.008, (230, 190, 175, 255))

out = img.resize((1024, 1024), Image.LANCZOS).convert('RGB')
out.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'leo_face.png'))
print('leo_face.png ができました')
