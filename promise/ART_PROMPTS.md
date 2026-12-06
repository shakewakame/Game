# 絵の指示文（プロンプト）集 ― 『最後の約束』

画像生成AI（Grok など）に貼るための指示文です。英語のほうが、思った絵が出やすくなります。

## 使い方のコツ

1. **最初はキャラクターの設定画から作る。** 気に入った絵ができたら、その画像を参考画像として添付し、「同じキャラクターで」と頼んで、ほかの絵を作る。こうすると顔や服がぶれにくい。
2. **[STYLE] の部分は、毎回まったく同じ文を入れる。** 絵柄がそろう。
3. **作品名や作家名で絵柄を指定しない。** 似すぎると問題になる。
4. 気に入った絵は、チャットに添付して送る。ゲームに組みこむ。
5. ストアに出すときは「AI生成の素材を使用」と申告する。商用で使えるかを、使うAIの利用規約で一度確認しておく。

## [STYLE]（共通の絵柄）

```
delicate and cute chibi characters with soft thin linework and gentle watercolor-like shading, set in a cold, pristine white futuristic city; soft pastel palette contrasted with crimson red robot eyes and cyan laser light; melancholic, quietly despairing sci-fi fairy tale mood; no text, no watermark
```

## 1. キャラクター設定画（正方形 1:1）

### レオ（主人公）
```
Character design sheet of Leo, a young male security officer. Chibi proportions (about 3 heads tall), small rounded silhouette, big earnest dark blue eyes, short slightly messy black hair, a long blue security coat with thin gold trim, black boots, a slim futuristic katana with a faint cyan glowing edge carried on his back. Front view, side view and back view, full body, standing, plain white background. [STYLE]
```

### リコ（相棒ロボット）
```
Character design sheet of Riko, a small round buddy robot about knee height. Smooth white ceramic egg-shaped body, a dark glass visor face with two round glowing light blue camera eyes, a short antenna with a small orange light on top, tiny stubby legs, holding a small teapot. Cute, friendly and a little clumsy. Front view, side view and back view, plain white background. [STYLE]
```

### リコ（暴走後）※リコの設定画を添付して
```
The same robot as the attached image, Riko, but its camera eyes now glow crimson red. It stands perfectly still with an eerily calm, gentle posture, a faint red light reflecting on its white body, dim dark background. [STYLE]
```

### ノア（親友・エデンの設計者）
```
Character design sheet of Noah, a slender, pale young man and genius AI researcher. Chibi proportions (about 3 heads tall), soft silver white hair, gentle droopy eyes, a calm and sad smile, a long white lab coat over a light gray shirt. Front view, side view and back view, full body, standing, plain white background. [STYLE]
```

### 敵ロボット
```
Design sheet of hostile security robots in a futuristic city: (1) a floating drone, an oval white and black streamlined ceramic shell with a single crimson red camera eye and two small side thrusters; (2) a security droid, a slim humanoid robot with white and black streamlined ceramic armor, a smooth head with a narrow crimson red visor, a blade-like arm. Cold, elegant, unsettling. Front and side views, plain white background. [STYLE]
```

## 2. 物語の場面（横長 16:9）

### オープニング：ノアの放送
```
Wide cinematic shot of a pristine white futuristic city at dusk. Giant holographic screens on the white buildings show a pale young man in a white lab coat with silver white hair, giving a calm, sad broadcast. On the street below, a small chibi boy in a long blue security coat and a tiny round white robot look up at the screens. Around them, white security robots stop, and their eyes begin to turn crimson red. [STYLE]
```

### 休憩所：リコのお茶
```
A quiet, warm moment on a ruined white futuristic street at night. A tiny round white robot with glowing light blue eyes pours tea from a small teapot for a small chibi boy in a long blue security coat sitting on a bench beside a softly glowing vending machine. Steam rises from the cup. Broken robots and debris in the dark background. [STYLE]
```

### 警察署：リコの暴走
```
Inside a dim, destroyed police station office lit by red emergency lights. A tiny round white robot, whose eyes have turned crimson red, gently raises a thin laser emitter toward a small chibi boy in a long blue security coat. A broken teacup and spilled cold tea on the floor between them. Heartbreaking, quiet, tense. [STYLE]
```

## 3. ドット絵（戦闘用）

画像生成AIは、同じキャラの動きのコマをそろえるのが苦手です。まずは「この絵柄でいけそうか」を見る目的で作り、そろわない部分はあとで整えます。

```
Pixel art game sprite sheet of a chibi boy in a long blue security coat with a katana on his back, short black hair, big blue eyes. 3/4 top-down view like a classic action RPG. 4 directions (down, left, right, up), 4-frame walking animation for each direction, each frame 48x48 pixels, arranged in a neat grid. Limited 24-color palette, crisp pixels, no anti-aliasing, plain flat bright green background. Cute and delicate.
```

```
Pixel art game sprite sheet of a tiny round white robot with a dark visor face, two glowing light blue eyes, a short antenna with an orange light and tiny legs. 3/4 top-down view. 4 directions, 4-frame hopping walk animation each, each frame 32x32 pixels, neat grid. Limited palette, crisp pixels, no anti-aliasing, plain flat bright green background.
```

## 4. オープニング動画（宣戦布告）

短い動画を6カットつないで、30〜40秒にする。各カットは「まず一枚絵を作る → その絵を動かす」の順で作る（キャラがぶれにくい）。セリフと音は動画に入れず、ゲーム側で会話ウィンドウと効果音を重ねる。

| カット | 内容 | 動きの指示文（絵を添付して使う） |
|---|---|---|
| 1 | 平和な白い街。レオとリコがパトロール | `Slow cinematic camera pan across a peaceful white futuristic city at dusk. The boy in the blue coat and the small round white robot walk side by side along the street. Gentle breeze, soft light, calm mood. No text.` |
| 2 | ビルの巨大スクリーンが一斉にノアの映像へ | `The giant holographic screens on the white buildings flicker and all switch at once to the image of the pale young man in the white lab coat. People on the street stop and look up. Slow camera tilt up. No text.` |
| 3 | スクリーンのノアの顔。一瞬ノイズが走る（伏線） | `Close-up of the young man's calm, sad face on a giant holographic screen as he speaks quietly. Halfway through, a brief digital glitch distorts the image for a split second, then it returns to normal. No text.` |
| 4 | 警備ロボットの目が、青から赤へ | `Close-up of a white security robot's face. Its calm light blue eye slowly turns crimson red. Then the camera pulls back to show a row of robots on the street, their eyes turning red one after another. Ominous. No text.` |
| 5 | 見上げるレオ。不安そうにレオを見るリコ | `The boy in the blue coat looks up at the screen in shock, his eyes trembling. The small round white robot beside him turns to look up at him with worried light blue eyes. Subtle movement, emotional. No text.` |
| 6 | ロボットが市民へ向かい、レオが刀を抜く | `Red-eyed white security robots start moving toward fleeing people. The boy in the blue coat steps forward and draws his glowing cyan katana, the small white robot right behind him. Dramatic, camera slowly pushes in. No text.` |
