---
sources:
  - infra/bin/shared.ts
  - infra/lib/account-scope.ts
  - infra/lib/stack-plan.ts
  - infra/lib/route53-records-stack.ts
  - infra/lib/route53-stack.ts
  - infra/lib/reports-hosting-stack.ts
  - infra/lib/github-actions-stack.ts
  - infra/lib/dev-lock-stack.ts
  - .github/workflows/deploy.yml
sources_hash: 61799b66393a31ec938b807fb1ab75d0ab1192e35e15120c8f79c764c0862f9e
---

# shared のデプロイ先

shared は、全サービスが使う基盤 (VPC、DNS、証明書、IAM、ECS クラスター、エラーイベントのテーブル、E2E レポートの置き場、dev のロックの置き場) を AWS に載せる。このほか、全サービスのデプロイ先に共通するしくみのうち、DNS レコードの作り方もここに書く。ホスト名の決め方や環境の切り替えなど、ほかの共通のしくみは nagiyu-platform の [デプロイ先](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/specs/deploy.md) にある。

## ホスト名

| 対象 | dev | prod |
|---|---|---|
| E2E レポート (shared) | `reports.dev.nagiyu.com` | `reports.nagiyu.com` |

DNS レコードは、自分のスタックが ALIAS で作る (環境によらない)。

## 共通のしくみ

### DNS レコードの作り方

DNS レコードの作り方は 3 通りある。サービスの文書は、どれに当たるかだけを書く。

| 通り | 内容 | 当たるもの |
|---|---|---|
| 基底スタック + shared の CNAME | dev は基底スタック自身が、dev のゾーンに CloudFront 向けの ALIAS (A) を作る。prod は、shared の `NagiyuSharedRoute53Records` が CNAME を持つ (サービスのスタックは prod のレコードを作らない) | CloudFront の基底スタックに乗るサービス (auth) |
| 基底スタック + shared の apex の ALIAS | dev は基底スタックが ALIAS を作る。prod は、shared の `NagiyuSharedRoute53Records` が apex に ALIAS を持つ (apex には CNAME を作れない) | ポータル |
| 自分のスタックで ALIAS | 環境によらず、自分のスタックが ALIAS を作る | shared の E2E レポート |

ALIAS の作り方 (ゾーンを SSM から引くこと) は [CloudFront の ALIAS レコード](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/cloudfront.md#alias-レコード)に、基底スタックが dev に作るレコードの名前の決め方は [dev の ALIAS レコード](https://github.com/nagiyu/nagiyu-infra-common/blob/develop/docs/cloudfront.md#dev-の-alias-レコード)にある。ゾーンの ID と名前の SSM パラメータは、shared の Route53 スタックが書く。

### prod の CNAME と apex

`infra/lib/route53-records-stack.ts` (prod アカウントだけに作る) が、prod のゾーン `nagiyu.com` に次のレコードを持つ。CNAME の向き先は CloudFront のディストリビューションのドメインで、コードに直書きしてある (TTL は 300 秒)。

| 種類 | 名前 | 内容 |
|---|---|---|
| CNAME | `tools` `auth` `admin` `quick-clip` `stock-tracker` `share-together` `niconico-mylist-assistant` `codec-converter` | 各サービスの CloudFront。`tools` は nagiyu/nagiyu-tools の、`niconico-mylist-assistant` は nagiyu/nagiyu-niconico-mylist-assistant の、`share-together` は nagiyu/share-together の、`codec-converter` は nagiyu/codec-converter の、`quick-clip` は nagiyu/quick-clip の、`stock-tracker` は nagiyu/stock-tracker のスタックの CloudFront を向く |
| ALIAS (A) | apex (`nagiyu.com`) | ポータルの CloudFront (CNAME は apex に作れない) |
| NS | `dev` | dev アカウントのゾーン (`dev.nagiyu.com`) への委任。4 つのネームサーバー |
| CNAME | Google Search Console の所有確認用 | Google への向き先 |
| CNAME | ACM 証明書の DNS 検証用 | ACM への向き先 |

prod のレコードは、サービスの CloudFront を作り直してドメインが変わったとき、ここを手で直す必要がある。dev のゾーンを作り直してネームサーバーが変わったときも、NS の値を直す。

## スタック

### shared

`infra/bin/shared.ts` が、次の順に作る。`{Env}` は CDK の context `env` (既定は `dev`) で、`Dev` または `Prod`。リージョンは `us-east-1` (環境変数で変えられる)。

デプロイ先のアカウントは、`CDK_DEFAULT_ACCOUNT` が prod のアカウントと dev のアカウントのどちらかで決まる。`CDK_DEFAULT_ACCOUNT` が無い合成 (認証情報が無いとき) では、context の `accountScope` (`prod` か `dev`。既定は `prod`) を使う。こうして決まる prod と dev の別を、アカウントのスコープと呼ぶ。dev アカウントには dev の資材だけを置く。スコープが決まらないときと、スコープに合わない `env` を渡したときは、エラーになる。エラーになるのは、次の場合である。

- `CDK_DEFAULT_ACCOUNT` が、prod のアカウントでも dev のアカウントでもない
- `CDK_DEFAULT_ACCOUNT` から決まるスコープと、context の `accountScope` が食い違う (`prod`・`dev` 以外の値も食い違いになる。`accountScope` を渡していなければ、この確かめはしない)
- `CDK_DEFAULT_ACCOUNT` が無く、渡した `accountScope` が `prod` でも `dev` でもない
- dev のスコープで `env=prod` を渡す (`CDK_DEFAULT_ACCOUNT` が dev のアカウントのときも、`accountScope=dev` で合成するときも)

| 順 | スタック | 範囲 | 役割 | 含むリソース |
|---|---|---|---|---|
| 1 | `NagiyuSharedVpc{Env}` | 両方 | VPC | VPC、サブネット |
| 2 | `NagiyuSharedRoute53` | 両方 | ホストゾーン | Route53 のパブリックホストゾーン (prod は `nagiyu.com`、dev アカウントは `dev.nagiyu.com`)。ゾーンの ID と名前を SSM に書く |
| 3 | `NagiyuSharedAcm` | 両方 | 証明書 | ACM 証明書 (`us-east-1`) |
| 4 | `NagiyuSharedRoute53Records` | prod のみ | prod の DNS レコード | 「prod の CNAME と apex」の表のレコード |
| 5 | `NagiyuSharedIamCore`、`NagiyuSharedIamApplication`、`NagiyuSharedIamContainer`、`NagiyuSharedIamIntegration` | 両方 | デプロイ用の IAM ポリシー | IAM の管理ポリシー |
| 6 | `NagiyuSharedIamClaudeReadonly` | 両方 | Claude の閲覧専用ポリシー | IAM の管理ポリシー |
| 7 | `NagiyuSharedIamClaude` | 両方 | Claude 用のロール | IAM のロール (prod アカウントにはユーザーも) |
| 8 | `NagiyuSharedIamGitHubOidc` | 両方 | GitHub Actions のロール | OIDC プロバイダー、IAM のロール。prod のロールは prod アカウント、dev と PR のロールは dev アカウントに置く |
| 9 | `NagiyuSharedEcsCluster{Env}` | 両方 | 共有 ECS クラスター | ECS クラスター |
| 10 | `NagiyuErrorEventsTable{Env}` | 両方 | エラーイベントのテーブル | DynamoDB テーブル。全サービスが書き、Admin が読む |
| 11 | `NagiyuE2eReportsHosting` | 両方 | E2E レポートの置き場 | S3 バケット、CloudFront、`reports` の ALIAS。ホスト名は `reports.<ゾーン名>` |
| 12 | `NagiyuSharedDevLock` | dev のみ | dev のロックの置き場 | S3 バケット `nagiyu-dev-lock` と、そのポリシー ([dev のロックの置き場](./resource/dev-lock.md)) |
| 13 | `NagiyuSharedInfraGitHubActions{Env}` | 両方 | このリポジトリの GitHub Actions が AWS に入るためのロール | IAM ロール (dev のアカウントは `nagiyu-shared-infra-github-actions-dev` と `-pr`、prod のアカウントは `-prod`) |

### GitHub Actions のロール

`NagiyuSharedInfraGitHubActions{Env}` のロールは、同じ名前の GitHub Environment (`dev` / `prod`) のジョブか、PR のジョブ (`-pr`) だけが引き受けられる。どのロールにも同じ権限が付く。`NagiyuSharedIamGitHubOidc` のロール (`nagiyu-github-actions-*`) とは別のもので、そちらは nagiyu-platform のワークフローが使う。

| 権限 | 使うところ |
|---|---|
| CDK の bootstrap のロール (`cdk-hnb659fds-*`) の引き受け | `cdk diff` と `cdk deploy` |
| スタック `CDKToolkit` への CloudFormation の操作と、bootstrap の資材 (ロール `cdk-hnb659fds-*`、バケット `cdk-hnb659fds-assets-*`、ECR のリポジトリ `cdk-hnb659fds-container-assets-*`、SSM のパラメータ `/cdk-bootstrap/hnb659fds/*`) への操作 | `cdk bootstrap` |

ロールができるまで CI は AWS に入れないため、スタックを最初に作るときは、合成したテンプレートを人が CloudFormation の画面から上げる。

## デプロイの流れ

### shared

`.github/workflows/deploy.yml` が行う。

| 項目 | 内容 |
|---|---|
| トリガー | develop・`integration/**`・master への push (`infra/` の、テストと文書を除くファイルと、このワークフローが変わったとき)。手動実行 (下の入力) |
| デプロイ先の環境 | 手動実行は選んだ環境。master への push は prod、それ以外の push は dev |
| AWS の認証 | デプロイ先の環境と同じ名前の GitHub Environment の変数 `AWS_ROLE_ARN` のロール |
| 並行実行 | 環境ごとに直列化する。実行中の run は止めず、待機中は最新だけ残す。dev のロックの判定と書き込みも、この直列化で重ならない |
| dev のロック | dev へのデプロイ (push と、手動実行の `deploy`) は、nagiyu-workflows の `dev-lock-pr`・`dev-lock`・`dev-lock-current` でロックを扱う。振る舞いは [nagiyu-workflows の dev のロック](https://github.com/nagiyu/nagiyu-workflows/blob/develop/docs/dev-lock.md) にある。置き場は [dev のロックの置き場](./resource/dev-lock.md) |

手動実行の入力は次のとおり。

| 入力 | 内容 |
|---|---|
| `environment` | `dev` か `prod` |
| `mode` | 差分を見るだけ (`diff`) か、デプロイまで行う (`deploy`) か |
| `pr-number` | dev へデプロイするときと `hold-only` のときの、ロックの持ち主の PR 番号。dev へのデプロイでは必須 |
| `hold` | ロックを持ち越し (`pr-{PR 番号}.hold`) にしてデプロイする |
| `hold-only` | デプロイせず、自分の PR のロックを持ち越しに付け替えるだけにする。環境は `dev` に限る |

```mermaid
flowchart TD
    A[diff<br/>PR を引く → ロック → 全スタックの差分] --> B[deploy<br/>ロール → CDK Bootstrap → 全スタック → current を書く]
```

| ジョブ | 内容 |
|---|---|
| `diff` | dev へのデプロイでは、先に PR を引いてロックを取る。PR を引けない push、ほかのブランチのロックがあるとき、`hold-only` のときは、差分を取らずに成功で終わり、`deploy` も走らない。develop へのマージでは、最初にマージ元の integration のロックを消す。そのあと全スタックの `cdk diff` をログに残す。手動実行で `diff` を選んだときは、ここで終わる |
| `deploy` | ロールのスタックをデプロイし、`cdk bootstrap` を呼び、全スタックをデプロイする (`--all`、承認を求めない)。ロールに足した権限が、同じ実行の bootstrap から効くよう、ロールのスタックを先に置く。dev では、最後に載せたブランチとコミットを `nagiyu-shared-infra/current` に書く |

どのジョブも、シークレット `DOMAIN_NAME` を CDK に渡す。ヘルスチェックはない。

## 理由

- dev アカウントに prod のロールを置かず、prod アカウントに dev と PR のロールを置かないのは、prod アカウントに dev や PR のロールがあると、dev の環境や pull_request の文脈から prod のアカウントを操作できてしまい、アカウントを分けた効果が薄れるため。
- IAM のデプロイ用ポリシーを 4 つのスタックに分けるのは、管理ポリシーのサイズに上限があるため。
- dev のゾーンを dev アカウントに置き、prod のゾーンからは NS で委任するのは、dev の DNS レコードと証明書の検証を dev アカウントの中で完結させるため。dev でサービスを足しても、prod の DNS は変わらない。
- サービスのスタックが prod の DNS レコードを作らないのは、prod のレコードを shared の CNAME で管理しているため。dev は基底スタックが ALIAS を作る。
- ロックの置き場のバケットは、このリポジトリのスタックにあるが、自分のデプロイのロックも、ほかのリポジトリと同じくそのバケットに置く。バケットは名前が固定で `RETAIN` なので、作り直す変更は CloudFormation の置き換えが名前の衝突で失敗し、ロックが黙って消えることはない。作り直しが要るときは、人が古いバケットを片づける作業になり、そのあいだは全リポジトリのロックが効かないので、その対応の中で扱う。
- デプロイのたびに `cdk bootstrap` を呼ぶのは、アカウントの CDK の bootstrap を土台が受け持つため。CDK の版を上げて新しい bootstrap が要るようになっても、土台と各サービスのデプロイが止まらない。`cdk bootstrap` は bootstrap のロールを経由せず、呼び出し元の権限でスタック `CDKToolkit` を作り・更新するので、ロールに bootstrap の資材への操作を直接付ける。
