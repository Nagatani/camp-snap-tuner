# Camp Snap V105 Filter Tuner

トイカメラ **Camp Snap V105** のカスタムフィルターファイル（`.flt`）を、USB 接続したブラウザから直接編集・プレビュー・書き込みできる完全ローカル動作の Web アプリ（PWA）です。

- **公開 URL (GitHub Pages):** https://nagatani.github.io/camp-snap-tuner/
- **UI:** [Letforge](https://github.com/Nagatani/Letforge)（Web Components 形式・実行時依存ゼロ）

## 主な機能

- **カメラ接続・直接書き込み（File System Access API）**
  - `showDirectoryPicker({ mode: 'readwrite' })` でカメラのストレージフォルダを取得
  - フォルダ内の `.flt` ファイルを一覧表示・読み込み・直接上書き保存
  - 保存完了時に「安全な取り外し」案内バナーを表示
- **非対応ブラウザ向けフォールバック**
  - iOS Safari / Firefox など `File System Access API` 非対応環境では、ローカル `.flt` 読み込みと `<a download>` によるダウンロード保存に対応
- **リアルタイムプレビュー**
  - HTML5 `<canvas>`（`getImageData` / `putImageData`）で元画像（`originalImageData`）を保持したままピクセル単位で即時反映
  - サンプル画像アップロード・初期ダミー画像・元画像比較スイッチ付き
  - スマホでも軽快に動くよう最大幅 480px に自動リサイズ
- **バイナリ解析 & 保守しやすい設計**
  - `src/core/flt-format.ts` にオフセット定義（`FLT_OFFSETS`）・エンコード / デコード・チェックサム計算を分離
  - Hex ダンプ表示・オフセット一覧・参考テキスト形式（`Key: Value`）プレビューを搭載
- **プリセット保存**
  - 内蔵プリセット 5 種 + `localStorage` へのマイプリセット保存・ワンタップ適用・削除
- **効果音 & ライト/ダークモード連動**
  - Letforge の `soft` テーマをベースに、ライト / ダークモード、効果音 ON/OFF を切り替え可能

## ワークフロー

1. Camp Snap V105 を USB 接続（マスストレージモード）
2. 「カメラフォルダを開く」でカメラのルートディレクトリを選択
3. 既存の `.flt` を読み込むか、スライダー / プリセットで調整
4. 「カメラへ直接保存」（非対応ブラウザでは「ダウンロード保存」後にコピー）
5. OS の**安全な取り外し**を実行してからケーブルを抜き、カメラの電源を入れ直して撮影

## `.flt` フォーマットについて

本プロトタイプはバイナリ解析・バイト編集の土台として `ArrayBuffer` / `Uint8Array` / `DataView` ベースの仮フォーマット（32 バイト固定長・Magic `CSFL`・加算チェックサム）で実装しています。

> コミュニティ情報ではファームウェア版によって `.flt` がプレーンテキスト（`Key: Value` 形式）のケースもあります。実機の `.flt` 仕様に合わせて調整する際は、[`src/core/flt-format.ts`](src/core/flt-format.ts) を中心に差し替えられる構成です。

## ブラウザ対応状況

| ブラウザ | 直接読み書き | ダウンロード / ローカル読込 |
| --- | --- | --- |
| Chrome / Edge (Desktop & Android) | 対応 | 対応 |
| Safari (iOS / macOS) | 非対応 | 対応 |
| Firefox | 非対応 | 対応 |

## ディレクトリ構成

```text
├── public/
│   ├── icons/icon.svg          # アプリアイコン
│   ├── manifest.webmanifest    # PWA マニフェスト
│   └── sw.js                   # オフライン用 Service Worker
└── src/
    ├── main.ts                 # UI 配線・状態管理・描画ループ
    ├── styles.css              # レイアウト（Letforge トークン準拠）
    ├── letforge/               # Letforge Web Components / アイコン / 効果音
    ├── core/
    │   ├── flt-format.ts       # .flt フォーマット定義・読み書き
    │   ├── image-filter.ts     # Canvas リアルタイム補正
    │   ├── sample-image.ts     # 初期表示用ダミー画像
    │   ├── camera-fs.ts        # File System Access API + フォールバック
    │   └── presets.ts          # プリセット管理（localStorage）
    └── ui/
        └── hex-dump.ts         # Hex ダンプ整形
```

## ローカル開発

Node.js 22 以上を推奨します。

```sh
npm install
npm run dev
```

型チェック・ビルド:

```sh
npm run build
```

## プライバシー・セキュリティ

すべての処理はブラウザ内（完全ローカル）で完結し、画像ファイルや `.flt` データを外部サーバーへ送信することはありません。脆弱性の報告は [`SECURITY.md`](SECURITY.md) をご覧ください。

## ライセンス

[MIT](LICENSE)
