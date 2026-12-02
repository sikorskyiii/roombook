import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import security from 'eslint-plugin-security';

export default tseslint.config(
  { ignores: ['dist', 'coverage', 'jest.config.js', 'test/jest-e2e.config.js'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  security.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }],
      // Хибнопозитиви на доступ до полів за змінним ключем — розглядаємо як ризик SAST у записці
      'security/detect-object-injection': 'off',
    },
  },
);
