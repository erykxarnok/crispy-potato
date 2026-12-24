const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  // TypeScript already checks that imports resolve, including the "@/" alias.
  { rules: { 'import/no-unresolved': 'off' } },
  { ignores: ['**/dist/*', '**/.expo/*', '**/node_modules/*', 'packages/core/src/database.types.ts', 'supabase/functions/*/index.ts'] },
]);
