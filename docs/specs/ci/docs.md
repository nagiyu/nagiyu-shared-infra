---
sources:
  - .github/workflows/check.yml
  - .github/workflows/docs-pages-deploy.yml
  - .github/workflows/docs-sources.yml
  - docs-site/.vitepress/config.mts
  - docs-site/.vitepress/theme/DocMeta.ts
  - docs-site/.vitepress/theme/index.ts
  - docs-site/.vitepress/theme/meta-render.ts
  - docs-site/src/constants.ts
  - docs-site/src/doc-meta.ts
  - docs-site/src/layout-tree.ts
  - docs-site/src/sidebar.ts
  - docs-site/src/sidebar-utils.ts
  - docs-site/src/tokenize.ts
  - docs/layout.json
sources_hash: 13ccec44dc23121355593d611ae5e79be4c5ac4bb32400cdcfda3eff25551220
---

# docs の検査と公開

`docs/` の文書を、PR で検査し、`develop` と `integration/**` への push で、このリポジトリの GitHub Pages に公開サイトとして載せる。文書の配置・frontmatter・リンクの決まりは、nagiyu-platform の [docs の書き方](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/docs.md) にある。ここには、このリポジトリでの検査の結線と、公開サイトの作りを書く。

## 起点

| ワークフロー | きっかけ | 条件 |
|---|---|---|
| `.github/workflows/docs-sources.yml` | `pull_request` | 向き先が `develop`、`master`、`integration/**`。変更したファイルでは絞らない |
| `.github/workflows/check.yml` の `docs-site` ジョブ | `pull_request` | 同じ。ほかのジョブと一緒に毎回走る |
| `.github/workflows/docs-pages-deploy.yml` | `push` | `develop` と `integration/**` への push。変更が `docs/**`、`docs-site/**`、このワークフローのいずれかにある |
| `.github/workflows/docs-pages-deploy.yml` | `workflow_dispatch` | 手動 |

検査の 2 本は、同じ PR の古いコミットの run を打ち切る。公開は、進行中の run を打ち切らない。

## 処理

### 配置・リンク・出典の検査 (`docs-sources.yml`)

nagiyu-workflows の `docs-sources` の action で `docs/` を検査し、結果を `docs-sources-comment` の action で PR のコメントにする。検査の中身 (`docs/layout.json` の配置、`docs/` の中で閉じた相対リンク、frontmatter、出典のハッシュ、`develop` と `master` 向けでの未実装) は、nagiyu-workflows の README の「docs-sources」にある。

配置の定義 `docs/layout.json` は、土台の仕様の木 (デプロイ先・用語・リソース・データ) に、`specs/ci/` を足したものである。`labels` は検査では読まず、公開サイトのサイドバーの表示名に使う。

### サイトの検査 (`check.yml` の `docs-site` ジョブ)

`docs-site/` は、`infra/` とは別の npm プロジェクトである。共通イメージ (`base`) の上で、`docs-site/` で `npm ci` し、lint、整形、テスト、型、`npm run build` を流す。テストは、`infra` ジョブと同じく、向き先によらずカバレッジのしきい値つきで流す。前のステップが落ちても後続を流し、1 回の run で全部の結果が見えるようにする (`npm ci` が落ちたときは、lint は飛ばし、整形から後を流す)。

ビルドは、文書の書き方が VitePress で通ること (壊れたリンクや、Vue と衝突する記法がないこと) と、すべての文書がサイドバーに載ることを確かめる。

### 公開 (`docs-pages-deploy.yml`)

| ジョブ | 内容 |
|---|---|
| `build` | 共通イメージ (`base`) の上で、`docs-site/` で `npm ci` と `npm run build` を行い、`actions/configure-pages` を実行して、`docs-site/.vitepress/dist` を Pages の成果物としてアップロードする |
| `deploy` | `build` の後、同じイメージの上で、環境 `github-pages` に `actions/deploy-pages` で公開する。環境の URL に公開先の URL を出す |

- 公開先は `https://nagiyu.github.io/<リポジトリ名>/` の 1 つで、`develop` と `integration/**` のどちらの push でも同じサイトに出す。後から公開した内容が載る。リポジトリ名は `docs-site/src/constants.ts` の `REPOSITORY_NAME` で持ち、`SITE_CONFIG` の `base` と `REPOSITORY_BLOB_URL` をそこから作る。
- 権限は、`contents: read`、`pages: write`、`id-token: write`。
- 同時実行は `concurrency.group: pages` で 1 本ずつにし、`cancel-in-progress: false` で進行中の公開を止めない。待機中の run は、最新だけが残る。

## 公開サイトの作り

VitePress で、`docs/` をそのままページの元 (`srcDir`) にする。

| 項目 | 内容 |
|---|---|
| サイトの設定値 | `docs-site/src/constants.ts` の `SITE_CONFIG` (title、description、lang、base) |
| サイドバー | `docs/layout.json` の `patterns` に当たる文書を、`docs/` の直下の章 (仕様) ごとの木にする。並びは `patterns` の順で、同じ形に当たるものは名前順。表示名は、`patterns` に固定の名前で書かれたディレクトリとファイルでは、`labels` でその名前に対応づけた表示名を使う。`labels` に無いものと、`<name>` に当たる文書では、文書は最初の `# ` の見出し (それも無ければ、拡張子を除いたファイル名)、ディレクトリはその名前にする。ホームの `docs/README.md` だけは、これによらず、「はじめに」として先頭に置く |
| 載らない文書 | `patterns` に当たらない文書と、2 か所に載る文書があれば、ビルドを止める |
| 出典の欄 | 各ページの先頭に、frontmatter の `sources` を、`docs-site/src/constants.ts` の `REPOSITORY_BLOB_URL` (`develop` のファイル) へのリンクとして並べる。縦に長くならないよう、リンクは折り畳みの中に入れる。`sources` が空のページには、欄を出さない |
| 本文 | HTML として解釈せず、`{{ }}` も文字として出す。文書は GitHub 上の Markdown として書かれているためである。mermaid の図を描く |
| 検索 | ローカルの全文検索。日本語を単語で引けるよう、語の切り方を `docs-site/src/tokenize.ts` で持つ |
| URL | 拡張子を付けない。各ディレクトリの `README.md` は、そのディレクトリの URL で開く |

`docs/` は `docs-site/` の外にあり、文書のページから `vue` を探しても `docs-site/` の依存に届かない。そのため、Vite の `resolve.alias` で `vue` を `docs-site/node_modules/vue` に向けている。

## 失敗したとき

| 場面 | 結果 |
|---|---|
| 配置、リンク、frontmatter、出典、未実装の検査が落ちる | `docs-sources.yml` の `check` が失敗し、PR のコメントに理由が出る |
| サイトの `npm ci`、lint、整形、テスト (カバレッジのしきい値を含む)、型、ビルドのどれかが落ちる | `check.yml` の `docs-site` ジョブが失敗する |
| 公開のビルドまたは公開の失敗 | その run が失敗し、サイトは前回の公開のまま残る |

## 理由

- サイトを `infra/` の npm プロジェクトに入れず、別の npm プロジェクトにするのは、VitePress と mermaid の依存を、CDK のアプリの依存と lockfile から切り離すためである。`infra/` の `npm ci` にも、サイトの `npm ci` にも、相手の依存が入らない。
- 配置とリンクの検査を、nagiyu-workflows の `docs-sources` に任せ、このリポジトリに検査のスクリプトを持たないのは、同じ検査を複数のリポジトリが写して持たないためである。サイトのビルドだけは、サイトの本体をこのリポジトリが持つので、このリポジトリの CI で確かめる。
- `docs/layout.json` に `specs/ci/` を足すのは、docs の公開のように、土台のコードではないワークフローの仕様の置き場所が要るためである。nagiyu-service-template と、nagiyu-platform の CI の仕様と同じ名前にそろえる。
- サイトの作りは、nagiyu-service-template の `docs-site/` にそろえる。同じ種類の仕組みを、同じ形で持つためである。
- 公開を打ち切らないのは、進行中の公開を途中で止めると、サイトが壊れた状態になりうるためである。

## 手順

### GitHub Pages を有効にする

リポジトリの Settings → Pages の「Build and deployment」の Source を「GitHub Actions」にする。`integration/**` からも公開するときは、Settings → Environments → `github-pages` の「Deployment branches and tags」に、`integration/**` を足す。

### 手元でサイトを見る

```sh
cd docs-site
npm ci
npm run dev
```
