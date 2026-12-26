// The linter that the directory of Obsidian runs on each release. Only the release workflow installs its plugin.
import { resolve } from 'node:path';
import { defineConfig, globalIgnores } from 'eslint/config';
import obsidianmd from 'eslint-plugin-obsidianmd';

export default defineConfig(
  globalIgnores(['main.js', 'node_modules/', 'tests/', 'docs/', '**/*.mjs']),
  ...obsidianmd.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: resolve(import.meta.dirname, '..') },
    },
  },
);
