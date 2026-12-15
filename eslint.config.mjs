import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import storybook from 'eslint-plugin-storybook';
import tsdoc from 'eslint-plugin-tsdoc';

const databaseIo = {
  group: [
    '@/lib/db/io',
    '@/lib/db/io/**',
    '**/lib/db/io',
    '**/lib/db/io/**',
    '**/db/io',
    '**/db/io/**',
  ],
  message: 'Import the database client only from lib/**/io and db scripts.',
};

const betterAuth = {
  group: ['better-auth', 'better-auth/**'],
  message: 'Import Better Auth only from lib/auth/io.',
};

const testSession = {
  group: ['@/lib/auth/io/test-session', '**/lib/auth/io/test-session'],
  message: 'The test session helper is only for end-to-end tests.',
};

const logicIo = {
  group: [
    '@/lib/**/io',
    '@/lib/**/io/**',
    '../io',
    '../io/**',
    '../../io',
    '../../io/**',
  ],
  message: 'Logic cannot import I/O modules.',
};

// Modules own their tables. Another module reads catalog data only through
// functions the catalog exports for it, never through its io internals.
const catalogIo = {
  group: ['@/lib/catalog/io', '@/lib/catalog/io/**'],
  message:
    'Only lib/catalog and the catalog pages import catalog io. Export a function from lib/catalog for other modules.',
};

const inventoryIo = {
  group: ['@/lib/inventory/io', '@/lib/inventory/io/**'],
  message:
    'Only lib/inventory and the admin pages import inventory io. Export a function from lib/inventory/public.ts for other modules.',
};

const purchasingIo = {
  group: ['@/lib/purchasing/io', '@/lib/purchasing/io/**'],
  message:
    'Only lib/purchasing and the admin pages import purchasing io. Export a function from lib/purchasing/public.ts for other modules.',
};

// Purchases write to the ledger; the ledger knows nothing about them.
const inventoryDependents = {
  regex: '^@/lib/purchasing(/.*)?$',
  message: 'Inventory does not import purchasing, which depends on it.',
};

// Stock and purchases depend on the catalog, never the other way around.
const catalogDependents = {
  regex: '^@/lib/(inventory|purchasing)(/.*)?$',
  message:
    'The catalog does not import modules that depend on it. Take what it needs as an argument from the action.',
};

// The catalog uses the shared database client and the access guard, and no
// other module's io.
const foreignIo = {
  regex: '^@/lib/(?!catalog/|db/|auth/)[^/]+/io(/.*)?$',
  message: "The catalog does not import another module's io.",
};

// These bypass the progress bar, so a click on them looks ignored.
const silentNavigation = [
  {
    name: 'next/link',
    message: 'Use AppLink, which reports the wait to the progress bar.',
  },
  {
    name: 'next/navigation',
    importNames: ['useRouter'],
    message: 'Use useNavigation, which reports the wait to the progress bar.',
  },
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  ...storybook.configs['flat/recommended'],
  {
    // CommonJS scripts load modules with require() by design.
    files: ['**/*.cjs'],
    rules: { '@typescript-eslint/no-require-imports': 'off' },
  },
  {
    // Tests pass plain images as fixtures; nothing is served to a browser.
    files: ['**/*.test.tsx'],
    rules: { '@next/next/no-img-element': 'off' },
  },
  {
    files: ['**/*.{ts,tsx,mts}'],
    plugins: { tsdoc },
    rules: { 'tsdoc/syntax': 'error' },
  },
  {
    files: ['**/*.{ts,tsx,mts}'],
    ignores: ['lib/**/io/**', 'db/**', 'e2e/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [databaseIo, betterAuth, testSession] },
      ],
    },
  },
  {
    files: ['app/admin/**/*.{ts,tsx}', 'components/**/*.{ts,tsx}'],
    ignores: ['components/app-link/**', 'components/navigation-progress/**'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          paths: silentNavigation,
          patterns: [databaseIo, betterAuth, testSession],
        },
      ],
    },
  },
  {
    files: ['lib/**/logic/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [databaseIo, betterAuth, testSession, logicIo] },
      ],
    },
  },
  {
    files: ['lib/catalog/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [databaseIo, betterAuth, testSession, catalogDependents] },
      ],
    },
  },
  {
    files: ['lib/catalog/logic/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            databaseIo,
            betterAuth,
            testSession,
            logicIo,
            catalogDependents,
          ],
        },
      ],
    },
  },
  {
    files: ['lib/**/io/**/*.{ts,tsx}'],
    ignores: [
      'lib/auth/io/**',
      'lib/catalog/io/**',
      'lib/inventory/io/**',
      'lib/purchasing/io/**',
    ],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            betterAuth,
            testSession,
            catalogIo,
            inventoryIo,
            purchasingIo,
          ],
        },
      ],
    },
  },
  {
    files: ['lib/inventory/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [databaseIo, betterAuth, testSession, inventoryDependents],
        },
      ],
    },
  },
  {
    files: ['lib/inventory/logic/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            databaseIo,
            betterAuth,
            testSession,
            logicIo,
            inventoryDependents,
          ],
        },
      ],
    },
  },
  {
    files: ['lib/inventory/io/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [betterAuth, testSession, catalogIo, inventoryDependents],
        },
      ],
    },
  },
  {
    files: ['lib/purchasing/io/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [betterAuth, testSession, catalogIo, inventoryIo] },
      ],
    },
  },
  {
    files: ['lib/catalog/io/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [betterAuth, testSession, foreignIo, catalogDependents] },
      ],
    },
  },
  {
    files: ['lib/auth/io/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [testSession, catalogIo, inventoryIo, purchasingIo] },
      ],
    },
  },
  {
    files: ['db/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [betterAuth, testSession] },
      ],
    },
  },
  {
    files: ['e2e/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        { patterns: [databaseIo, betterAuth] },
      ],
    },
  },
  globalIgnores([
    // Default ignores of eslint-config-next:
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    // Installed agent skills and local or generated files:
    '.agents/**',
    '.claude/**',
    '.cursor/**',
    'tmp/**',
    'coverage/**',
    'test-results/**',
    'playwright-report/**',
    'blob-report/**',
    'storybook-static/**',
    'db/schema.d.ts',
  ]),
  // Lint the Storybook config, which starts with a dot.
  globalIgnores(['!.storybook'], 'Include Storybook directory'),
]);

export default eslintConfig;
