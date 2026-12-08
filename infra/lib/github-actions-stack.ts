import * as cdk from 'aws-cdk-lib';
import * as iam from 'aws-cdk-lib/aws-iam';
import { Construct } from 'constructs';
import { GitHubActionsRoles, createCdkBootstrapAssumeRoleStatement } from '@nagiyu/infra-common';

/** このリポジトリ。ロールを引き受けられるのは、このリポジトリの GitHub Actions だけ */
export const GITHUB_REPOSITORY = {
  name: 'nagiyu/nagiyu-shared-infra',
  ownerId: 153594832,
  repositoryId: 1486933419,
} as const;

/** CDK の bootstrap の qualifier。アカウントは既定の値で bootstrap してある */
const CDK_QUALIFIER = 'hnb659fds';

/** `cdk bootstrap` が作り・更新するスタックの名前 */
const CDK_TOOLKIT_STACK_NAME = 'CDKToolkit';

/**
 * GitHub Actions 用ロールのスタックのプロパティ
 */
export interface GitHubActionsStackProps extends cdk.StackProps {
  /**
   * このスタックを置くアカウントの環境。dev のアカウントは dev と pr、prod のアカウントは prod のロールができる
   */
  environment: 'dev' | 'prod';
}

/**
 * このリポジトリの GitHub Actions が AWS に入るための IAM ロールのスタック
 *
 * ロールができるまで CI は AWS に入れないため、最初の 1 回は合成したテンプレートを
 * 人が CloudFormation の画面から上げて作る。そのため Lambda・アセットを持たない。
 *
 * 土台のスタックのデプロイは、bootstrap のロールを引き受けて行う。
 * アカウントの CDK の bootstrap は土台が受け持ち、デプロイのたびに `cdk bootstrap` を呼ぶ。
 * `cdk bootstrap` は、bootstrap のロールを経由せず、呼び出し元の権限で CDKToolkit のスタックと
 * その資材を直接作り・更新するので、それらへの操作をロールに直接付ける。
 */
export class GitHubActionsStack extends cdk.Stack {
  public readonly roles: GitHubActionsRoles;

  constructor(scope: Construct, id: string, props: GitHubActionsStackProps) {
    super(scope, id, props);

    const { environment } = props;

    // 画面から上げるテンプレートが、合成したときの認証のアカウントに縛られないよう、ARN はトークンのまま組み立てる
    const partition = cdk.Aws.PARTITION;
    const region = cdk.Aws.REGION;
    const account = cdk.Aws.ACCOUNT_ID;

    this.roles = new GitHubActionsRoles(this, 'GitHubActionsRoles', {
      repository: GITHUB_REPOSITORY.name,
      ownerId: GITHUB_REPOSITORY.ownerId,
      repositoryId: GITHUB_REPOSITORY.repositoryId,
      environment,
      policyStatements: [
        createCdkBootstrapAssumeRoleStatement(CDK_QUALIFIER),
        // CloudFormation の資材の更新は、CDK の版によって呼ぶ API が変わるので、操作は絞らず、
        // 相手を bootstrap のスタックとその資材に絞る
        new iam.PolicyStatement({
          actions: ['cloudformation:*'],
          resources: [
            `arn:${partition}:cloudformation:${region}:${account}:stack/${CDK_TOOLKIT_STACK_NAME}/*`,
          ],
        }),
        new iam.PolicyStatement({
          actions: ['iam:*'],
          resources: [`arn:${partition}:iam::${account}:role/cdk-${CDK_QUALIFIER}-*`],
        }),
        new iam.PolicyStatement({
          actions: ['s3:*'],
          resources: [`arn:${partition}:s3:::cdk-${CDK_QUALIFIER}-assets-${account}-${region}`],
        }),
        new iam.PolicyStatement({
          actions: ['ecr:*'],
          resources: [
            `arn:${partition}:ecr:${region}:${account}:repository/cdk-${CDK_QUALIFIER}-container-assets-${account}-${region}`,
          ],
        }),
        new iam.PolicyStatement({
          actions: ['ssm:*'],
          resources: [
            `arn:${partition}:ssm:${region}:${account}:parameter/cdk-bootstrap/${CDK_QUALIFIER}/*`,
          ],
        }),
      ],
    });

    cdk.Tags.of(this).add('Application', 'nagiyu');
    cdk.Tags.of(this).add('Service', 'nagiyu-shared-infra-github-actions');
    cdk.Tags.of(this).add('Environment', environment);
    cdk.Tags.of(this).add('ManagedBy', 'CDK');
  }
}
