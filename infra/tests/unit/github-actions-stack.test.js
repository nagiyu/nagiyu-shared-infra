const cdk = require('aws-cdk-lib');
const { Template, Match } = require('aws-cdk-lib/assertions');

require('ts-node/register/transpile-only');
const { GitHubActionsStack } = require('../../lib/github-actions-stack');

describe('GitHubActionsStack', () => {
  const createTemplate = (environment) => {
    const app = new cdk.App();
    const stack = new GitHubActionsStack(app, 'TestGitHubActionsStack', {
      environment,
      env: { region: 'us-east-1' },
    });
    return Template.fromStack(stack);
  };

  const findStatement = (template, action) => {
    const policies = Object.values(template.findResources('AWS::IAM::Role')).flatMap(
      (role) => role.Properties.Policies ?? []
    );
    return policies
      .flatMap((policy) => policy.PolicyDocument.Statement)
      .find((statement) => statement.Action === action);
  };

  it('dev のアカウントには dev と pr のロールを作る', () => {
    const template = createTemplate('dev');

    template.resourceCountIs('AWS::IAM::Role', 2);
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'nagiyu-shared-infra-github-actions-dev',
    });
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'nagiyu-shared-infra-github-actions-pr',
    });
  });

  it('prod のアカウントには prod のロールだけを作る', () => {
    const template = createTemplate('prod');

    template.resourceCountIs('AWS::IAM::Role', 1);
    template.hasResourceProperties('AWS::IAM::Role', {
      RoleName: 'nagiyu-shared-infra-github-actions-prod',
    });
  });

  it('このリポジトリの ID を含む sub で信頼を絞る', () => {
    const template = createTemplate('prod');

    template.hasResourceProperties('AWS::IAM::Role', {
      AssumeRolePolicyDocument: {
        Statement: [
          Match.objectLike({
            Condition: {
              StringEquals: Match.objectLike({
                'token.actions.githubusercontent.com:sub':
                  'repo:nagiyu@153594832/nagiyu-shared-infra@1486933419:environment:prod',
              }),
            },
          }),
        ],
      },
    });
  });

  it('bootstrap のロールを引き受けられる', () => {
    const statement = findStatement(createTemplate('dev'), 'sts:AssumeRole');

    expect(JSON.stringify(statement.Resource)).toContain(':role/cdk-hnb659fds-*');
  });

  it.each([
    ['cloudformation:*', ':stack/CDKToolkit/*'],
    ['iam:*', ':role/cdk-hnb659fds-*'],
    ['s3:*', ':s3:::cdk-hnb659fds-assets-'],
    ['ecr:*', ':repository/cdk-hnb659fds-container-assets-'],
    ['ssm:*', ':parameter/cdk-bootstrap/hnb659fds/*'],
  ])('bootstrap のための %s は、bootstrap の資材だけに付ける', (action, resource) => {
    const statement = findStatement(createTemplate('dev'), action);

    expect(statement).toBeDefined();
    expect(JSON.stringify(statement.Resource)).toContain(resource);
  });
});
