---
sources:
  - infra/lib/dev-lock-stack.ts
  - infra/lib/stack-plan.ts
  - infra/lib/iam/iam-claude-access-stack.ts
  - infra/bin/shared.ts
sources_hash: f6a595160282ddc5bcc25aa988018c79e5ff6f9e090d90fa33e90930e498cebd
---

# dev のロックの置き場

dev 環境を、ほかのブランチのデプロイと取り合わないようにするロックを置く S3 バケット。dev のアカウントにだけ作り、全リポジトリで共用する。ロックを置くのは各リポジトリのデプロイのワークフローで、消すのは確認を終えた側 (Claude を含む) である。

## 使う側との約束

使う側が当てにしてよいのは、次の 3 つ。

| 項目 | 値 |
|---|---|
| バケット名 | `nagiyu-dev-lock` (dev のアカウント、`us-east-1`) |
| 読み書きできる主体 | dev のアカウントの、名前が `-github-actions-dev` で終わるロール |
| Claude (`nagiyu-claude`) にできること | オブジェクトの一覧・読み取り・削除。書き込みはできない |

キーの形はバケットでは縛らない。どんなキーを置き、どう読むかは、ロックを使う側が決める。

## リソース

スタック名は `NagiyuSharedDevLock` (dev のアカウントだけ)。

| 名前 | 種類 | 用途 |
|---|---|---|
| `nagiyu-dev-lock` | S3 バケット | ロックの置き場。非公開 |
| (バケットのポリシー) | S3 バケットポリシー | デプロイ用のロールに読み書きを許す |
| `nagiyu-claude-dev-lock-policy` | 管理ポリシー (`NagiyuSharedIamClaude` の中) | Claude のロールに、ロックの削除を許す |

バケット名は `infra/lib/stack-plan.ts` の `DEV_LOCK_BUCKET_NAME` で決まる。

## 設定値

| 項目 | 値 |
|---|---|
| 暗号化、パブリックアクセスのブロック、HTTPS 限定 | 固定 ([サービスの S3 バケット](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/service-bucket.md)) |
| バージョニング | なし |
| ライフサイクル | なし (期限で消さない) |
| 削除ポリシー | `RETAIN` |

## 権限

| 誰が | 許可する操作 | 対象 | どこで許すか |
|---|---|---|---|
| dev のアカウントの `*-github-actions-dev` のロール | `s3:ListBucket` | バケット | バケットのポリシー |
| 同上 | `s3:GetObject`、`s3:PutObject`、`s3:DeleteObject` | バケットの中のオブジェクト | バケットのポリシー |
| `nagiyu-claude` (dev) | `s3:DeleteObject` | バケットの中のオブジェクト | `nagiyu-claude-dev-lock-policy` |
| `nagiyu-claude` (dev) | 一覧と読み取り | バケットとオブジェクト | 閲覧ポリシー ([Claude の AWS アクセス](./claude-access.md)) |

バケットのポリシーは、主体を `*` とし、条件で `aws:PrincipalAccount` を dev のアカウントに、`aws:PrincipalArn` を `arn:aws:iam::<dev のアカウント>:role/*-github-actions-dev` に絞る。

## 理由

- **バケットのポリシーで、ロールの名前の形に許す**: 各リポジトリのデプロイ用のロール (dev) は、`@nagiyu/infra-common` の `GitHubActionsRoles` が `{リポジトリ名}-github-actions-dev` の名前で作る。名前の形で許せば、リポジトリを足しても、そのリポジトリの側にも土台の側にも変更が要らない。同じアカウントの主体には、バケットのポリシーだけで権限が届く。
- **`aws:PrincipalAccount` を固定の値で絞る**: `aws:PrincipalArn` はワイルドカードを含むので、それだけでは、パブリックアクセスのブロックに公開のポリシーとして扱われ、ポリシーを付けられない。
- **dev のロールだけに許し、PR のロール (`-github-actions-pr`) には許さない**: ロックを置くのは、dev へデプロイするワークフローだけである。
- **Claude には削除だけを足す**: ロックを置くのはワークフロー、消すのは確認を終えた側、という分担にしている。一覧と読み取りは閲覧ポリシーで足りる。
- **Claude の削除を、dev-operations のポリシーと分ける**: dev-operations のポリシーは Lambda の実行だけを受け持つ。
- **期限で消さない**: 期限で消すと、使っている最中のロックが外れる。残ったロックは、使う側が片づける。
- **dev のアカウントにだけ置く**: ロックで排他するのは dev 環境だけである。
