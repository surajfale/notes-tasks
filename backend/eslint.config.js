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
      // Express error handlers need the 4-arg signature even if `next` is unused.
      'no-unused-vars': ['error', { args: 'after-used', argsIgnorePattern: '^(_|next$)', caughtErrors: 'none' }],
    },
  },
  {
    // Ollama errors are axios errors, and their config holds the API key in
    // the Authorization header. winston's format.errors() serializes `cause`,
    // so attaching it would put the key in the logs. The service logs the
    // safe fields itself and throws a fresh error on purpose.
    files: ['src/services/ollamaService.js'],
    rules: { 'preserve-caught-error': 'off' },
  },
  {
    files: ['src/**/*.test.js'],
    languageOptions: { globals: { ...globals.jest } },
  },
];
