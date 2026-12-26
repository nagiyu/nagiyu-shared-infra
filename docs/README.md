---
sources: []
---

# nagiyu の土台のドキュメント

土台は、nagiyu の全サービスが乗る AWS の基盤 (VPC、DNS と証明書、デプロイと閲覧用の IAM、共有の ECS クラスター、エラーイベントのテーブル、E2E レポートの置き場、dev のロックの置き場) である。ここには、その仕様を置く。文書の正本は、このリポジトリの `docs/` にある。

## 章の読み分け

| 章 | 読むとき |
|---|---|
| 仕様 | 土台に何がどこにあり、どう動くかを知りたいとき。デプロイ先・リソース・データ・用語・CI に分かれる |

仕様のうち、出典になったコードがある文書では、ページの先頭にそのコードのファイルを載せている。文書の書き方は、nagiyu-platform の [docs の書き方](https://github.com/nagiyu/nagiyu-platform/blob/develop/docs/platform/rules/docs.md) に従う。
