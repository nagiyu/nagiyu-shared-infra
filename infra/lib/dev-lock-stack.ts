import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as s3 from 'aws-cdk-lib/aws-s3';
import { Construct } from 'constructs';
import { createServiceBucket } from '@nagiyu/infra-common';

/**
 * ロールの名前のうち、各リポジトリのデプロイ用のロール (dev) に共通する末尾。
 * `@nagiyu/infra-common` の `GitHubActionsRoles` が `{リポジトリ名}-github-actions-dev` の名前で作る
 */
export const DEV_DEPLOY_ROLE_NAME_SUFFIX = '-github-actions-dev';

export interface DevLockStackProps extends cdk.StackProps {
  /** ロックを置く S3 バケットの名前 */
  bucketName: string;
}

/**
 * dev 環境のロックを置く S3 バケットのスタック。dev のアカウントにだけ作る。
 *
 * 全リポジトリで共用し、デプロイのワークフローがロックを置き、確認を終えた側が消す。
 * 読み書きの権限は、使う側のロールではなく、このバケットのポリシーで、名前が
 * `*-github-actions-dev` のロールにまとめて与える。リポジトリを足しても、そのリポジトリの
 * ロールに権限を足さずに済むようにするため。
 */
export class DevLockStack extends cdk.Stack {
  public readonly bucket: s3.IBucket;

  constructor(scope: Construct, id: string, props: DevLockStackProps) {
    super(scope, id, props);

    // ロックは、置いた側か消す側が片づけるまで残す。期限で消すと、使っている最中のロックが外れる
    const bucket = createServiceBucket(this, 'LockBucket', {
      bucketName: props.bucketName,
      versioned: false,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });
    this.bucket = bucket;

    // 同じアカウントの主体には、バケットのポリシーだけで権限が届く。
    // aws:PrincipalAccount を固定の値で絞るのは、パブリックアクセスのブロックに、
    // 公開のポリシーとして扱われないようにするため (aws:PrincipalArn はワイルドカードを含むので、それだけでは足りない)
    const deployRoleConditions = {
      StringEquals: { 'aws:PrincipalAccount': this.account },
      ArnLike: {
        'aws:PrincipalArn': `arn:${this.partition}:iam::${this.account}:role/*${DEV_DEPLOY_ROLE_NAME_SUFFIX}`,
      },
    };

    bucket.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: 'AllowDevDeployRolesListLocks',
        effect: iam.Effect.ALLOW,
        principals: [new iam.AnyPrincipal()],
        actions: ['s3:ListBucket'],
        resources: [bucket.bucketArn],
        conditions: deployRoleConditions,
      })
    );

    bucket.addToResourcePolicy(
      new iam.PolicyStatement({
        sid: 'AllowDevDeployRolesReadWriteLocks',
        effect: iam.Effect.ALLOW,
        principals: [new iam.AnyPrincipal()],
        actions: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject'],
        resources: [bucket.arnForObjects('*')],
        conditions: deployRoleConditions,
      })
    );

    cdk.Tags.of(this).add('Application', 'nagiyu');
    cdk.Tags.of(this).add('Service', 'platform');
    cdk.Tags.of(this).add('Component', 'dev-lock');

    new cdk.CfnOutput(this, 'BucketName', {
      value: bucket.bucketName,
      description: 'S3 bucket for dev environment locks',
    });
  }
}
