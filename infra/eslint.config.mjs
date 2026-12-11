import baseConfig from '@nagiyu/eslint-config/base';
import globals from 'globals';

export default [
  ...baseConfig,
  {
    // テストは Jest が CommonJS のまま読む .js で書いており、require で読み込むほかに手段が無い
    files: ['tests/**/*.js'],
    languageOptions: {
      sourceType: 'commonjs',
      globals: {
        ...globals.node,
        ...globals.jest,
      },
    },
    rules: {
      '@typescript-eslint/no-require-imports': 'off',
    },
  },
];
