// ESLint flat config (ESLint 9+ no longer reads .eslintrc files).
const js = require('@eslint/js');
const globals = require('globals');

module.exports = [
  js.configs.recommended,
  {
    files: ['src/**/*.js'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'commonjs',
      globals: { ...globals.node },
    },
    rules: {
      // Lint had no config until the ESLint 10 upgrade, so these pre-existing
      // findings are warnings for now; promote to 'error' once cleaned up.
      // Express error handlers need the 4-arg signature even if `next` is unused.
      'no-unused-vars': ['warn', { args: 'after-used', argsIgnorePattern: '^(_|next$)', caughtErrors: 'none' }],
      'no-useless-escape': 'warn',
      'preserve-caught-error': 'warn',
    },
  },
  {
    files: ['src/**/*.test.js'],
    languageOptions: { globals: { ...globals.jest } },
  },
];
