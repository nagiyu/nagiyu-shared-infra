---
sources:
  - infra/lib/reports-hosting-stack.ts
sources_hash: 2ad1374c7ee3e5002c6eccf974820816c5ae7c32eef5527edf259a531f663ed7
---

# CloudFront の共通部品の使い方

CloudFront ディストリビューションの共通部品 (`CloudFrontStackBase` と `createResponseHeadersPolicy`) を、このリポジトリのスタックがどう使うか。部品の既定値、OAC、Lambda@Edge、レスポンスヘッダーポリシーの振る舞いは、[CloudFront](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/cloudfront.md) にある。

このリポジトリで CloudFront を持つのは、[E2E レポート](./e2e-reports.md)だけである。ホスト名は[デプロイ先](../deploy.md)にある。

## レスポンスヘッダーポリシーの使い方

E2E レポートは、`CloudFrontStackBase` を使わず、`createResponseHeadersPolicy` を直接呼ぶ。

X-Frame-Options は `SAMEORIGIN` にする。自身のフレームを表示するため、`DENY` では表示できない。`CloudFrontStackBase` は指定を渡さず常に `DENY` なので、`SAMEORIGIN` にするには `createResponseHeadersPolicy` を直接呼ぶ。

### noindex

検索エンジンに載せないため、noindex を有効にする。
