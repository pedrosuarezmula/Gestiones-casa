// Revisión estática: sobre todo, variables sin definir (no-undef) e importaciones sin usar.
import js from '@eslint/js';
import globals from 'globals';

export default [
  js.configs.recommended,
  {
    files: ['public/js/**/*.js'],
    languageOptions: {ecmaVersion: 2024, sourceType: 'module', globals: {...globals.browser}},
    rules: {
      'no-unused-vars': ['warn', {args: 'none', varsIgnorePattern: '^_', caughtErrors: 'none'}],
      'no-empty': ['error', {allowEmptyCatch: true}]
    }
  },
  {
    // Parte de Tasker: script clásico que usa la lógica de lib/tiempo.js y las funciones de Tasker.
    files: ['tasker/**/*.js'],
    languageOptions: {ecmaVersion: 2024, sourceType: 'script', globals: {...globals.browser, global: 'readonly', setGlobal: 'readonly', flash: 'readonly',
      porDias: 'readonly', solPorDias: 'readonly', evaluarDia: 'readonly', lavadora: 'readonly', vigilar: 'readonly'}},
    rules: {'no-unused-vars': ['error', {varsIgnorePattern: '^tendido$', caughtErrors: 'none'}], 'no-empty': ['error', {allowEmptyCatch: true}]}
  },
  {ignores: ['public/tasker/**']},  // generado con npm run tasker
  {
    files: ['tests/**/*.mjs', 'scripts/**/*.mjs', 'eslint.config.js'],
    languageOptions: {ecmaVersion: 2024, sourceType: 'module', globals: {...globals.node}}
  }
];
