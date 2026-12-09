import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['dist', 'node_modules', 'src-tauri/target', 'src-tauri/gen'] },
  {
    files: ['**/*.{ts,tsx}'],
    extends: [js.configs.recommended, ...tseslint.configs.recommended],
    languageOptions: { globals: globals.browser },
    plugins: { 'react-hooks': reactHooks },
    rules: {
      ...reactHooks.configs.recommended.rules,
      // Enforces the "only storage/ talks to Tauri" rule from CONTRIBUTING.md, which
      // keeps the future web build possible. Overridden below for the allowed folders.
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['@tauri-apps/*'], message: 'Only src/storage and src/settings may import Tauri APIs.' }] },
      ],
    },
  },
  {
    files: ['src/storage/**', 'src/settings/**'],
    rules: { 'no-restricted-imports': 'off' },
  },
);
