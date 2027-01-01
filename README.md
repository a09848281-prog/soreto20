# Access Monitor (local-only)

白い訪問者ページと、同じブラウザ内の統計を確認するページです。データ保存はブラウザの `localStorage` のみで、サーバーや外部DBは使用しません。

## Pages
- `index.html`: 白いページ。右上にこのブラウザ内の累計訪問回数を表示します。
- `admin.html`: 同じブラウザ内の累計回数と最終訪問日時を表示します。
- `privacy.html`: 保存方式についての説明です。

## 重要な制限
localStorage / Cookie は訪問者それぞれの端末・ブラウザ内に保存されるため、サイト全体の訪問者数を集計できません。別の人が別端末から開いた回数、訪問者のIPアドレス、IPからの推定地域、全員共通のリアルタイム人数は取得できません。これらを集計するにはサーバーまたは共有データベースが必要です。

同じブラウザであっても、ブラウザデータの削除、プライベートブラウズ、別ブラウザや別端末では記録が分かれます。数字はブラウザ側で変更できるため、監査用の正確なアクセスログではありません。

## 公開
GitHub Actions workflow `.github/workflows/pages.yml` が `main` へのpushでGitHub Pagesをデプロイします。リポジトリのPages設定がまだ無効な場合は、GitHubの **Settings → Pages → Build and deployment → Source: GitHub Actions** を一度設定してください。

公開URL: https://a09848281-prog.github.io/soreto20/
管理ページ: https://a09848281-prog.github.io/soreto20/admin.html
