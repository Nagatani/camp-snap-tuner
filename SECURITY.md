# Security Policy

## サポート対象バージョン

本プロジェクトは `main` ブランチおよび GitHub Pages で公開中の最新版のみをサポートします。

## 脆弱性の報告

セキュリティ上の問題を見つけた場合は、**公開 Issue を作成せず**、GitHub の
[Private Vulnerability Reporting](https://github.com/Nagatani/camp-snap-tuner/security/advisories/new)
からご報告ください。

## データ処理とプライバシー

- 本アプリは完全クライアントサイド（SPA / PWA）で動作します。
- 選択したフォルダ内のファイル、`.flt` データ、サンプル画像、プリセット設定（`localStorage`）はすべて端末内で処理され、外部サーバーへ送信されません。
- `File System Access API` のアクセス権限はユーザーが明示的に選択したフォルダのみに限定されます。
