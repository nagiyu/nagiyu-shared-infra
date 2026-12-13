# nagiyu-shared-infra

nagiyu の全サービスが乗る AWS の土台 (VPC、Route53 のゾーン、証明書、デプロイと閲覧用の IAM、GitHub の OIDC のプロバイダ、共有の ECS クラスター、エラーイベントのテーブル、E2E レポートの置き場、dev のロックの置き場) を持つ。土台の仕様は [`docs/`](./docs/) にある。

運用ルール・skill・agent・docs の正本は [nagiyu-platform](https://github.com/nagiyu/nagiyu-platform) にある。

## 構成

| 場所 | 中身 |
|---|---|
| `infra/` | AWS CDK のアプリ。ルートに `package.json` は無い |
| `docs/` | 土台の仕様 |
| `docs-site/` | `docs/` を GitHub Pages に公開する VitePress のサイト。`infra/` とは別の npm プロジェクト |

## 開発

`infra/` の中で `npm ci` してから、各 script を使う。

```sh
cd infra
npm ci
npm run lint
npm run format:check
npm run test:coverage  # カバレッジが 80% を下回ると失敗する
npm run build
```

`docs-site/` も同じく、その中で `npm ci` してから、各 script を使う (lint・format:check・test:coverage と、型の確かめの `npx tsc -p .`、サイトのビルドの `npm run build`)。

PR では `.github/workflows/check.yml` が `infra/` と `docs-site/` の検査を、`.github/workflows/docs-sources.yml` が `docs/` の検査を流す。

## docs のサイト

`docs/` の文書は、`develop` と `integration/**` に入ると、`.github/workflows/docs-pages-deploy.yml` が `https://nagiyu.github.io/nagiyu-shared-infra/` に公開する。手元で見るときは、`docs-site/` で依存を入れて開く。

```sh
cd docs-site
npm ci
npm run dev
```

文書は `docs/layout.json` の配置のどれかに置く。当たらない場所に置くと、PR の検査とサイトのビルドが落ちる。検査と公開の仕組みと、GitHub Pages の設定は `docs/specs/ci/docs.md` にある。

## ブランチとリリース

- 既定のブランチは `develop`
- 配るもの (`infra/` の土台のスタック) を変える変更は、Issue のマイルストーンの版の `integration/vX.Y.Z` へ、作業ブランチから PR で入れる。配るものを変えない変更 (`docs/` など) は、`develop` へ PR で入れる
- 版は `infra/package.json` の `version` に持つ。リリースでは、`integration/vX.Y.Z` の上で版を上げ、`integration/vX.Y.Z` から `develop` へ、`develop` から `master` へ PR で出す
- 決まりは nagiyu-platform の [ブランチの規約](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/branching.md) と [リリースの規約](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/release.md) にある

## ライセンス

MIT と Apache-2.0 のどちらかを選んで使える (`MIT OR Apache-2.0`)。

- [MIT License](./MIT_LICENSE)
- [Apache License 2.0](./Apache_LICENSE)
