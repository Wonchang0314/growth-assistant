import eslint from '@eslint/js';
import prettier from 'eslint-config-prettier';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  // .claude/worktrees는 다른 세션이 쓰는 git 워크트리다(그 안에서 따로 검사한다).
  { ignores: ['**/dist/', '**/coverage/', '**/node_modules/', '.claude/worktrees/'] },
  eslint.configs.recommended,
  tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      // Nest 모듈은 데코레이터만 붙은 빈 클래스다.
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
    },
  },
  {
    files: ['**/*.{js,mjs}'],
    extends: [tseslint.configs.disableTypeChecked],
    // 설정 파일과 .claude/hooks의 Node 스크립트
    languageOptions: { globals: { process: 'readonly', console: 'readonly' } },
  },
  {
    // ADR-0015: core는 기능 모듈(tutor)을 모른다.
    files: ['apps/server/src/core/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [{ group: ['**/tutor/**'], message: 'core는 tutor를 모른다 (ADR-0015)' }] },
      ],
    },
  },
  {
    // ADR-0046: game-core는 서버와 브라우저 양쪽에서 그대로 돈다. 허용하는 라이브러리는 zod뿐이다.
    files: ['packages/game-core/src/**/*.ts'],
    ignores: ['**/*.spec.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(?!zod$)[^./]',
              message: 'game-core는 zod 말고 다른 라이브러리·Node 내장 모듈을 쓰지 않는다 (ADR-0046)',
            },
          ],
        },
      ],
    },
  },
  // ADR-0020: quiz 모듈 안의 레이어 의존 방향. presentation → application → domain, infrastructure → application·domain.
  quizLayer(
    'domain',
    ['application', 'infrastructure', 'presentation'],
    ['@nestjs/*', 'drizzle-orm', 'drizzle-orm/*', 'zod', '@modelcontextprotocol/*'],
  ),
  quizLayer(
    'application',
    ['infrastructure', 'presentation'],
    ['drizzle-orm', 'drizzle-orm/*', '@modelcontextprotocol/*'],
  ),
  quizLayer('infrastructure', ['presentation'], []),
  prettier,
);

/** [layer] 폴더가 [layers] 폴더와 [packages]를 import하지 못하게 한다. */
function quizLayer(layer, layers, packages) {
  const patterns = [
    { group: layers.map((l) => `**/${l}/**`), message: `quiz ${layer}는 ${layers.join('·')}를 모른다 (ADR-0020)` },
  ];
  if (packages.length > 0)
    patterns.push({ group: packages, message: `quiz ${layer}는 이 라이브러리를 모른다 (ADR-0020)` });
  return {
    files: [`apps/server/src/tutor/quiz/${layer}/**/*.ts`],
    rules: { 'no-restricted-imports': ['error', { patterns }] },
  };
}
