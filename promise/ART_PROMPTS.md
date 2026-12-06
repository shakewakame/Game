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
Character design sheet of Leo, a young male security officer. Chibi proportions (about 3 heads tall), small rounded silhouette, big earnest dark blue eyes, short slightly messy black hair, a long blue security coat with thin gold trim, black boots, a police-issue light baton at his hip (a short white and blue grip that projects a blade of cyan light made of thin layered light segments). Front view, side view and back view, full body, standing, plain white background. [STYLE]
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
Pixel art game sprite sheet of a chibi boy in a long blue security coat with a police light baton at his hip, short black hair, big blue eyes. 3/4 top-down view like a classic action RPG. 4 directions (down, left, right, up), 4-frame walking animation for each direction, each frame 48x48 pixels, arranged in a neat grid. Limited 24-color palette, crisp pixels, no anti-aliasing, plain flat bright green background. Cute and delicate.
```

```
Pixel art game sprite sheet of a tiny round white robot with a dark visor face, two glowing light blue eyes, a short antenna with an orange light and tiny legs. 3/4 top-down view. 4 directions, 4-frame hopping walk animation each, each frame 32x32 pixels, neat grid. Limited palette, crisp pixels, no anti-aliasing, plain flat bright green background.
```

## 4. オープニング（漫画形式の一枚絵）

動画のかわりに、漫画のコマのような一枚絵を6枚つなぐ。ゲーム側で、コマを順に出し、ゆっくりした拡大・揺れ・ノイズの演出、会話ウィンドウ、効果音を重ねる。

- 吹き出しや文字は絵に入れない（セリフはゲーム側で出すので、英語版にも対応できる）。
- キャラクターの設定画を添付して作ると、顔や服がぶれにくい。
- カッコ内の比率（16:9 か 1:1）で作る。

### カット1：平和な白い街を、レオとリコがパトロール（16:9）
```
Wide shot of a peaceful white futuristic city at dusk. The boy in the blue coat and the small round white robot from the attached images walk side by side along a clean white street, chatting happily. Holographic signs, soft evening light. Delicate and cute chibi style with soft thin linework and gentle watercolor-like shading, cold white futuristic city, soft pastel palette with crimson red and cyan light accents, melancholic sci-fi fairy tale mood. Single manga panel illustration, no speech bubbles, no text, no watermark.
```

### カット2：ビルの巨大スクリーンに、ノアの放送が映る（16:9）
```
Low angle shot of white skyscrapers. Every giant holographic screen on the buildings shows the same pale young man with silver white hair in a white lab coat, speaking calmly. Small people on the street stop and look up. Delicate and cute chibi style with soft thin linework and gentle watercolor-like shading, cold white futuristic city, soft pastel palette with crimson red and cyan light accents, melancholic sci-fi fairy tale mood. Single manga panel illustration, no speech bubbles, no text, no watermark.
```

### カット3：スクリーンのノアの顔。一瞬のノイズ（伏線）（1:1）
```
Close-up of the pale young man's calm, sad face on a giant holographic screen. A thin band of digital glitch noise cuts across part of the image, subtle and unsettling. Delicate and cute chibi style with soft thin linework and gentle watercolor-like shading, cold white futuristic city, soft pastel palette with crimson red and cyan light accents, melancholic sci-fi fairy tale mood. Single manga panel illustration, no speech bubbles, no text, no watermark.
```

### カット4：警備ロボットの目が赤く染まる（1:1）
```
Extreme close-up of a white ceramic security robot's face. Its camera eye glows crimson red, with a faint trace of the light blue it used to be fading at the edge. Ominous red light. Delicate and cute chibi style with soft thin linework and gentle watercolor-like shading, cold white futuristic city, soft pastel palette with crimson red and cyan light accents, melancholic sci-fi fairy tale mood. Single manga panel illustration, no speech bubbles, no text, no watermark.
```

### カット5：見上げるレオと、不安そうなリコ（1:1）
```
The boy in the blue coat from the attached image looks up in shock, eyes trembling. The small round white robot beside him looks up at him with worried light blue eyes. Emotional close shot. Delicate and cute chibi style with soft thin linework and gentle watercolor-like shading, cold white futuristic city, soft pastel palette with crimson red and cyan light accents, melancholic sci-fi fairy tale mood. Single manga panel illustration, no speech bubbles, no text, no watermark.
```

### カット6：ロボットが市民へ。レオが光刃警棒を起動する（16:9）
```
Red-eyed white security robots advance toward fleeing people on the white street. The boy in the blue coat steps forward and ignites his police light baton, a blade of cyan light segments extending from the grip, the small round white robot right behind him. Dramatic low angle. Delicate and cute chibi style with soft thin linework and gentle watercolor-like shading, cold white futuristic city, soft pastel palette with crimson red and cyan light accents, melancholic sci-fi fairy tale mood. Single manga panel illustration, no speech bubbles, no text, no watermark.
```

