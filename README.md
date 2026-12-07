# nagiyu-shared-infra

nagiyu の全サービスが乗る AWS の土台 (VPC、Route53 のゾーン、証明書、デプロイと閲覧用の IAM、GitHub の OIDC のプロバイダ、共有の ECS クラスター、エラーイベントのテーブル、E2E レポートの置き場) を持つ。土台の仕様は [`docs/`](./docs/) にある。

運用ルール・skill・agent・docs の正本は [nagiyu-platform](https://github.com/nagiyu/nagiyu-platform) にある。

## 構成

| 場所 | 中身 |
|---|---|
| `infra/` | AWS CDK のアプリ。npm のプロジェクトはここだけで、ルートに `package.json` は無い |
| `docs/` | 土台の仕様 |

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

PR では `.github/workflows/check.yml` が `infra/` の検査を、`.github/workflows/docs-sources.yml` が `docs/` の検査を流す。

## ブランチとリリース

- 既定のブランチは `develop`。作業ブランチから `develop` へ PR で入れる
- リリースがあるリポジトリは、`develop` から `release/vX.Y.Z` を切って版を上げ、`master` へ PR を出す。`master` に入ったら、版が変わったものをリリースする
- 考え方は nagiyu-platform の [ブランチの規約](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/branching.md) と同じ

## ライセンス

MIT と Apache-2.0 のどちらかを選んで使える (`MIT OR Apache-2.0`)。

- [MIT License](./MIT_LICENSE)
- [Apache License 2.0](./Apache_LICENSE)
