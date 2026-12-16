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

# ---- 目：静かな表情。上まぶたが少し下りて、黒目の上をおおう ----
EY, EW, EH = -0.25, 0.20, 0.215   # 目の中心の高さ・横の半径・縦の半径
LASH = (22, 22, 30, 255)


def lid(cx, s, x):
    """上まぶたの高さ。ほぼ水平で、目じり側がわずかに下がる"""
    k = (x - cx) / EW            # -1〜1
    return EY + EH * 0.68 - 0.035 * k * k - 0.03 * (k * s)


for s in (1, -1):
    cx = s * 0.40
    eye = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ed = ImageDraw.Draw(eye)
    # 白目
    ed.ellipse([X(cx - EW), Y(EY + EH), X(cx + EW), Y(EY - EH)], fill=(255, 255, 255, 255))
    # 黒目：上が濃く、下が少し明るい紺（全体に暗め）
    n = 40
    for i in range(n):
        t = i / (n - 1)
        c = (int(20 + 40 * t), int(24 + 48 * t), int(38 + 64 * t), 255)
        top = EY + EH * 0.95 - t * EH * 1.9
        iw = EW * 0.95
        ed.rectangle([X(cx - iw), Y(top), X(cx + iw), Y(top - EH * 1.9 / n) + 2], fill=c)
    im = Image.new('L', (S, S), 0)
    ImageDraw.Draw(im).ellipse([X(cx - EW * 0.95), Y(EY + EH * 0.98), X(cx + EW * 0.95), Y(EY - EH * 0.96)], fill=255)
    base = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(base).ellipse([X(cx - EW), Y(EY + EH), X(cx + EW), Y(EY - EH)], fill=(255, 255, 255, 255))
    base.paste(eye, (0, 0), im)
    bd2 = ImageDraw.Draw(base)
    bd2.ellipse([X(cx - EW * 0.3), Y(EY + EH * 0.25), X(cx + EW * 0.3), Y(EY - EH * 0.35)], fill=(14, 16, 28, 255))   # 瞳孔
    rf = Image.new('RGBA', (S, S), (0, 0, 0, 0))   # 下の反射（重ねて塗る）
    ImageDraw.Draw(rf).ellipse([X(cx - EW * 0.55), Y(EY - EH * 0.4), X(cx + EW * 0.55), Y(EY - EH * 0.85)], fill=(90, 120, 170, 90))
    base.alpha_composite(rf.filter(ImageFilter.GaussianBlur(S * 0.006)))
    base.putalpha(Image.composite(Image.new('L', (S, S), 255), Image.new('L', (S, S), 0), base.split()[3].point(lambda v: 255 if v > 0 else 0)))
    bd2 = ImageDraw.Draw(base)
    # ハイライト：上まぶたのすぐ下に小さめ、下に点
    hx, hy = cx - s * EW * 0.28, lid(cx, s, cx - s * EW * 0.28) - EH * 0.2
    bd2.ellipse([X(hx - EW * 0.16), Y(hy + EH * 0.13), X(hx + EW * 0.16), Y(hy - EH * 0.13)], fill=(255, 255, 255, 245))
    bd2.ellipse([X(cx + s * EW * 0.35 - EW * 0.07), Y(EY - EH * 0.5 + EH * 0.06), X(cx + s * EW * 0.35 + EW * 0.07), Y(EY - EH * 0.5 - EH * 0.06)], fill=(255, 255, 255, 200))
    # まぶたより上を消す
    mask = Image.new('L', (S, S), 255)
    pts = [(X(cx - EW * 1.2), 0)] + [(X(x), Y(lid(cx, s, x))) for x in (cx - EW * 1.2 + EW * 2.4 * i / 40 for i in range(41))] + [(X(cx + EW * 1.2), 0)]
    ImageDraw.Draw(mask).polygon(pts, fill=0)
    img.paste(base, (0, 0), Image.composite(base.split()[3], Image.new('L', (S, S), 0), mask))
    d = ImageDraw.Draw(img)
    # 上まつげ：まぶたの線に沿って太く。目じりで少しはねる
    line = [(X(x), Y(lid(cx, s, x) + 0.008)) for x in (cx - EW * 1.0 + EW * 2.0 * i / 30 for i in range(31))]
    d.line(line, fill=LASH, width=int(S * 0.02), joint='curve')
    ox = cx + s * EW * 1.0
    d.line([(X(ox), Y(lid(cx, s, ox) + 0.008)), (X(ox + s * 0.05), Y(lid(cx, s, ox) - 0.03))], fill=LASH, width=int(S * 0.012))
    # 下まつげ：細く短い線
    d.arc([X(cx - EW * 0.7), Y(EY + EH * 0.6), X(cx + EW * 0.7), Y(EY - EH * 1.0)], 60, 120, fill=(110, 85, 85, 255), width=int(S * 0.004))
    # 眉：ほぼまっすぐ、少しだけ下がり気味（前髪に半分隠れる）
    d.line([(X(cx - s * EW * 0.8), Y(EY + EH * 1.68)), (X(cx + s * EW * 0.75), Y(EY + EH * 1.66))], fill=(55, 45, 45, 255), width=int(S * 0.006))

# ---- 口：小さく、少しだけ微笑む ----
d.arc([X(-0.06), Y(-0.56), X(0.06), Y(-0.62)], 20, 160, fill=(170, 100, 95, 255), width=int(S * 0.005))
# ---- 鼻：ほんの小さな影 ----
ell(0.0, -0.46, 0.012, 0.008, (230, 190, 175, 255))

out = img.resize((1024, 1024), Image.LANCZOS).convert('RGB')
out.save(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'leo_face.png'))
print('leo_face.png ができました')
