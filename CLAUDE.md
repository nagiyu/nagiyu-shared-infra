# CLAUDE.md

## 運用ルール

運用ルール・skill・agent・docs は [nagiyu-platform](https://github.com/nagiyu/nagiyu-platform) にある。
このリポジトリだけでセッションが始まったら、nagiyu-platform を add_repo で足して、その CLAUDE.md を読むこと。

## このリポジトリ固有のこと

- nagiyu の全サービスが乗る AWS の土台を持つ。中身は nagiyu-platform の `infra/shared` と、`docs/platform/specs` のうち土台の文書から移したもの
- `infra/` は CDK のアプリ。`npm ci` と各 script は `infra/` で行う
- `docs-site/` (docs の公開サイト) は、`infra/` とは別の npm プロジェクト。`npm ci` と各 script は `docs-site/` で行う。作りは nagiyu-service-template の `docs-site/` にそろえている
- `docs/` の文書は frontmatter の `sources` と `sources_hash` で出典を持ち、PR で `.github/workflows/docs-sources.yml` が検査する。`sources` のコードを変えて落ちたら、文書の本文が今のコードと合っているかを見直してから、コメントに出るハッシュを `sources_hash` に書く
