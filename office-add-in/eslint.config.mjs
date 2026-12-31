/*
 * SPDX-FileCopyrightText: 2025 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

// Stays on ESLint 9: eslint-plugin-jsx-a11y does not support ESLint 10 yet, and eslint-plugin-office-addins 5 (which
// does) requires TypeScript 5. Upgrade when both allow it; renovate.json holds eslint below 10 here until then.
import js from "@eslint/js";
import tanstackQuery from "@tanstack/eslint-plugin-query";
import jsxA11y from "eslint-plugin-jsx-a11y";
import officeAddins from "eslint-plugin-office-addins";
import reactHooks from "eslint-plugin-react-hooks";
import testingLibrary from "eslint-plugin-testing-library";
import globals from "globals";
import tseslint from "typescript-eslint";

const officeAddinsRules = Object.fromEntries(
  Object.entries(
    officeAddins.configs.recommended.find((c) => c.plugins?.["office-addins"]).rules
  ).filter(([rule]) => rule.startsWith("office-addins/"))
);

// Rules of the presets that the code does not pass yet. Fix the findings of a rule, then remove it here.
const rulesNotYetOn = Object.fromEntries(
  [
    "@typescript-eslint/no-base-to-string",
    "@typescript-eslint/no-deprecated",
    "@typescript-eslint/no-floating-promises",
    "@typescript-eslint/no-misused-promises",
    "@typescript-eslint/no-misused-spread",
    "@typescript-eslint/no-unnecessary-condition",
    "@typescript-eslint/no-unsafe-argument",
    "@typescript-eslint/no-unsafe-assignment",
    "@typescript-eslint/no-unsafe-call",
    "@typescript-eslint/no-unsafe-member-access",
    "@typescript-eslint/no-unsafe-return",
    "@typescript-eslint/prefer-promise-reject-errors",
    "@typescript-eslint/require-await",
    "@typescript-eslint/restrict-plus-operands",
    "@typescript-eslint/use-unknown-in-catch-callback-variable",
    "react-hooks/exhaustive-deps",
    "react-hooks/immutability",
    "react-hooks/incompatible-library",
  ].map((rule) => [rule, "off"])
);

// Rules not yet on in tests only. Same deal: fix the findings, then remove the rule here.
const testRulesNotYetOn = Object.fromEntries(
  [
    "@typescript-eslint/no-non-null-assertion",
    "@typescript-eslint/no-unnecessary-type-assertion",
    "@typescript-eslint/no-unsafe-class-instance-assignment",
    "@typescript-eslint/no-unsafe-enum-assignment",
    "no-restricted-syntax",
    "testing-library/no-dom-import",
    "testing-library/no-node-access",
    "testing-library/no-unnecessary-act",
  ].map((rule) => [rule, "off"])
);

export default tseslint.config(
  {
    ignores: ["dist/**", "coverage/**"],
  },
  {
    files: ["src/**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      reactHooks.configs.flat.recommended,
      tanstackQuery.configs["flat/recommended"],
      jsxA11y.flatConfigs.strict,
    ],
    plugins: { "office-addins": officeAddins },
    languageOptions: {
      globals: {
        ...globals.browser,
        Office: "readonly",
        OfficeRuntime: "readonly",
        Word: "readonly",
        Excel: "readonly",
        PowerPoint: "readonly",
      },
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      ...officeAddinsRules,
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/dot-notation": [
        "error",
        { allowPrivateClassPropertyAccess: true, allowProtectedClassPropertyAccess: true },
      ],
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
      "@typescript-eslint/no-empty-function": ["error", { allow: ["arrowFunctions", "methods"] }],
      // `||` on text, numbers and booleans is deliberate: an empty text counts as missing.
      "@typescript-eslint/prefer-nullish-coalescing": [
        "error",
        { ignorePrimitives: { boolean: true, number: true, string: true } },
      ],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          args: "after-used",
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
          ignoreRestSiblings: true,
        },
      ],
      // Strict equality only, so a check for null cannot silently miss undefined, or the other way around.
      eqeqeq: "error",
      // Jira ticket references belong in commit messages and pull request descriptions, not in code.
      "no-warning-comments": ["error", { terms: ["pz-", "pdct-"], location: "anywhere" }],
      ...rulesNotYetOn,
    },
  },
  {
    files: ["src/**/*.test.{ts,tsx}", "src/test/**/*.{ts,tsx}"],
    extends: [testingLibrary.configs["flat/react"]],
    rules: {
      // expect(mock.method) only reads the mock, it never calls the method without its object.
      "@typescript-eslint/unbound-method": "off",
      "testing-library/no-debugging-utils": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector:
            "TSAsExpression > TSAsExpression[typeAnnotation.type='TSUnknownKeyword'] > ObjectExpression.expression",
          message:
            "Use fromPartial<T>({ … }) from @total-typescript/shoehorn instead of casting an object literal through unknown: it keeps the fields you do write type-checked.",
        },
      ],
      ...testRulesNotYetOn,
    },
  }
);
