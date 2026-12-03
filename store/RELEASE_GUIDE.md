# リリース手順（Android / Google Play）

## このリポジトリで用意済みのもの
- `android/` … Capacitor 8 の Android プロジェクト（縦画面固定、バイブ許可、AdMob組み込み済み）
- `.github/workflows/android.yml` … push するたびに GitHub Actions がビルド
  - 毎回: テスト用 APK（`hari-no-ana-test-apk`）
  - アップロード鍵を登録したら: Google Play 提出用 AAB（`hari-no-ana-play-bundle`）
- `store/` … アイコン、フィーチャー グラフィック、スクリーンショット、掲載文の下書き
- `docs/privacy.html` … プライバシーポリシー（【開発者名】【連絡先メールアドレス】を埋める）

## GitHub に登録する値（Settings ＞ Secrets and variables ＞ Actions）
AdMob の ID はリポジトリに設定済み（提出用 AAB だけ本物、テスト用 APK は Google のテスト広告）。
- アプリID: ca-app-pub-9361218965649203~2443825650（android/app/build.gradle）
- リワード広告ユニット: ca-app-pub-9361218965649203/8785551924（.github/workflows/android.yml）

Secrets（秘密の値）
- `KEYSTORE_BASE64` … アップロード鍵（.jks）を base64 にした文字列
- `KEYSTORE_PASSWORD` / `KEY_ALIAS` / `KEY_PASSWORD`

自分の端末で本物の広告をタップしないこと（AdMob の無効なトラフィック扱いになる）。

## 本人がやること
1. テスト用 APK をスマホに入れて動作確認
2. Google Play Console に登録（25ドル、本人確認に数日）
3. AdMob に登録し、アプリとリワード広告ユニットを作成
4. クローズドテスト（12人以上 × 14日間）
5. 製品版として公開

## クローズドテスト（12人×14日）の進め方 ※次にやること
個人アカウントは、本番公開の前に「12人以上が14日間続けて参加したクローズドテスト」が必要。
1. Play Console「テスト ＞ クローズド テスト」でトラックを作り、GitHub Actions で作った署名済み AAB をアップロード。国は日本（英語版の掲載もするなら他の国も）。
2. テスターは「Google グループ」で指定（groups.google.com でグループを作り「誰でも参加可」）。保存後に出る「ウェブで参加」リンクを配る。
3. 15〜20人を目標に集める：家族・友だち／X の「#テスター募集」「#相互テスト」「#個人開発」／Reddit の r/AndroidClosedTesting・r/TestersCommunity。
4. 14日間アンインストールしないでもらう。期間中に1〜2回アプリを更新しておく（審査の質問に答えやすくなる）。
5. 14日後、ダッシュボードの「製品版へのアクセスを申請」。テスト内容の質問に答える。審査は数日〜1週間。

## 英語版（海外向け）
- ゲームは端末の言語が日本語なら日本語、それ以外なら英語で表示。タイトル画面の「Language / 言語」ボタンで切り替え可。
- アプリ名：英語端末では「Thread the Needle Challenge」、日本語端末では「針の穴チャレンジ」。
- Play Console の「ストアの設定 ＞ 翻訳を管理」で「英語（米国）」を追加し、store/listing.md 下部の英語版を貼る。
- プライバシーポリシーは日英併記（docs/privacy.html）。
