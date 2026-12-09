const cdk = require('aws-cdk-lib');
const { Template, Match } = require('aws-cdk-lib/assertions');

require('ts-node/register/transpile-only');
const { DevLockStack } = require('../../lib/dev-lock-stack');

const ACCOUNT = '123456789012';

const createTemplate = () => {
  const app = new cdk.App();
  const stack = new DevLockStack(app, 'TestDevLockStack', {
    bucketName: 'nagiyu-dev-lock',
    env: { account: ACCOUNT, region: 'us-east-1' },
  });
  return Template.fromStack(stack);
};

const findDeployRoleStatement = (template, sid) => {
  const policies = template.findResources('AWS::S3::BucketPolicy');
  const statements = Object.values(policies).flatMap(
    (policy) => policy.Properties.PolicyDocument.Statement
  );
  return statements.find((statement) => statement.Sid === sid);
};

const EXPECTED_CONDITION = {
  StringEquals: { 'aws:PrincipalAccount': ACCOUNT },
  ArnLike: {
    'aws:PrincipalArn': {
      'Fn::Join': [
        '',
        ['arn:', { Ref: 'AWS::Partition' }, `:iam::${ACCOUNT}:role/*-github-actions-dev`],
      ],
    },
  },
};

describe('DevLockStack', () => {
  it('指定した名前で、バージョニングなし・削除時に残すバケットを作る', () => {
    const template = createTemplate();

    template.resourceCountIs('AWS::S3::Bucket', 1);
    template.hasResourceProperties('AWS::S3::Bucket', {
      BucketName: 'nagiyu-dev-lock',
      VersioningConfiguration: Match.absent(),
      LifecycleConfiguration: Match.absent(),
    });
    template.hasResource('AWS::S3::Bucket', {
      DeletionPolicy: 'Retain',
      UpdateReplacePolicy: 'Retain',
    });
  });

  it('パブリックアクセスをすべてブロックする', () => {
    const template = createTemplate();

    template.hasResourceProperties('AWS::S3::Bucket', {
      PublicAccessBlockConfiguration: {
        BlockPublicAcls: true,
        BlockPublicPolicy: true,
        IgnorePublicAcls: true,
        RestrictPublicBuckets: true,
      },
    });
  });

  it('各リポジトリのデプロイ用のロール (dev) に、バケットの一覧だけを許す', () => {
    const statement = findDeployRoleStatement(createTemplate(), 'AllowDevDeployRolesListLocks');

    expect(statement).toBeDefined();
    expect(statement.Effect).toBe('Allow');
    expect(statement.Principal).toEqual({ AWS: '*' });
    expect(statement.Action).toBe('s3:ListBucket');
    expect(statement.Resource).toEqual({ 'Fn::GetAtt': [expect.any(String), 'Arn'] });
    expect(statement.Condition).toEqual(EXPECTED_CONDITION);
  });

  it('各リポジトリのデプロイ用のロール (dev) に、オブジェクトの読み取り・書き込み・削除だけを許す', () => {
    const statement = findDeployRoleStatement(
      createTemplate(),
      'AllowDevDeployRolesReadWriteLocks'
    );

    expect(statement).toBeDefined();
    expect(statement.Effect).toBe('Allow');
    expect(statement.Principal).toEqual({ AWS: '*' });
    expect(statement.Action).toEqual(['s3:GetObject', 's3:PutObject', 's3:DeleteObject']);
    expect(statement.Resource).toEqual({
      'Fn::Join': ['', [{ 'Fn::GetAtt': [expect.any(String), 'Arn'] }, '/*']],
    });
    expect(statement.Condition).toEqual(EXPECTED_CONDITION);
  });

  it('バケット名を CfnOutput として公開する', () => {
    const template = createTemplate();

    expect(Object.keys(template.findOutputs('*'))).toEqual(
      expect.arrayContaining([expect.stringContaining('BucketName')])
    );
  });
});
