import type { UserConfig } from "vite-plus";

/**
 * Oxfmt settings.
 */
export const fmt = {
  ignorePatterns: ["pnpm-lock.yaml", "CHANGELOG.md"],
  jsdoc: {
    commentLineStrategy: "multiline",
  },
  sortImports: true,
} satisfies UserConfig["fmt"];

/**
 * Oxlint settings for Node.js libraries.
 */
export const lint = {
  jsPlugins: ["vite-plus/oxlint-plugin"],
  categories: {
    correctness: "error",
    nursery: "error",
    perf: "error",
  },
  env: {
    node: true,
  },
  options: {
    typeAware: true,
    typeCheck: true,
  },
  plugins: [
    // https://oxc.rs/docs/guide/usage/linter/plugins.html#supported-plugins
    // enabled by default
    "eslint",
    "typescript",
    "unicorn",
    "oxc",

    // optional
    "import",
    "node",
    "promise",
    "vitest",
  ],
  rules: {
    eqeqeq: ["error", "always", { null: "ignore" }],
    "max-lines-per-function": "off",
    "no-inline-comments": "off",

    "typescript/array-type": ["error", { default: "array-simple" }],
    "typescript/consistent-type-assertions": "error",
    "typescript/consistent-type-imports": "error",
    "typescript/no-explicit-any": "error",
    "typescript/no-unnecessary-type-assertion": "error",
    "typescript/no-unnecessary-type-conversion": "error",
    "typescript/non-nullable-type-assertion-style": "error",
    "typescript/prefer-readonly-parameter-types": "off",

    "unicorn/custom-error-definition": "error",
    "unicorn/switch-case-braces": "error",

    "import/consistent-type-specifier-style": "error",
    "import/max-dependencies": "off",

    "node/no-path-concat": "error",

    "vite-plus/prefer-vite-plus-imports": "error",
  },
  overrides: [
    {
      files: ["**/*.test.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
      rules: {
        // Vitest fixtures require an object-destructuring first parameter; allow `({}, use) => {}`.
        "no-empty-pattern": ["error", { allowObjectPatternsAsParameters: true }],
      },
    },
  ],
} satisfies UserConfig["lint"];

/**
 * `vp pack` settings for ESM-only libraries. Set `entry` in each project.
 */
export const pack = {
  attw: { level: "error", profile: "esm-only" },
  clean: true,
  dts: {
    generator: "tsgo",
  },
  fixedExtension: true,
  format: "esm",
  fromVite: true,
  minify: "dce-only",
  nodeProtocol: true,
  outDir: "dist",
  publint: true,
  sourcemap: false,
  treeshake: true,
  unused: true,
} satisfies UserConfig["pack"];

/**
 * Vitest settings.
 */
export const test = {
  benchmark: {
    include: ["**/*.{bench,benchmark}.{js,mjs,cjs,ts,mts,cts,jsx,tsx}"],
  },
  passWithNoTests: true,
  typecheck: {
    enabled: true,
  },
} satisfies UserConfig["test"];
