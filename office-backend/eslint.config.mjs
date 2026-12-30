/*
 * SPDX-FileCopyrightText: 2025 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

// Rules of the presets that the code does not pass yet. Fix the findings of a rule, then remove it here.
const rulesNotYetOn = Object.fromEntries(
  [
    "@typescript-eslint/no-deprecated",
    "@typescript-eslint/no-non-null-assertion",
    "@typescript-eslint/no-unnecessary-condition",
    "@typescript-eslint/return-await",
    "@typescript-eslint/use-unknown-in-catch-callback-variable",
  ].map((rule) => [rule, "off"]),
);

// Rules not yet on in tests only. Same deal: fix the findings, then remove the rule here.
const testRulesNotYetOn = Object.fromEntries(
  [
    "@typescript-eslint/no-unsafe-assignment",
    "@typescript-eslint/require-await",
  ].map((rule) => [rule, "off"]),
);

export default defineConfig(
  {
    ignores: ["dist/**", "coverage/**"],
  },
  {
    files: ["src/**/*.ts", "test/**/*.ts"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
    ],
    languageOptions: {
      globals: globals.node,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/dot-notation": [
        "error",
        { allowPrivateClassPropertyAccess: true, allowProtectedClassPropertyAccess: true },
      ],
      "@typescript-eslint/no-confusing-void-expression": ["error", { ignoreArrowShorthand: true }],
      "@typescript-eslint/no-extraneous-class": ["error", { allowStaticOnly: true }],
      // void is a valid type argument, e.g. for vi.fn and Promise, but this rule rejects it.
      "@typescript-eslint/no-invalid-void-type": "off",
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
      // Read configuration from envServerSchema in envSchema.ts, so every variable is validated at startup.
      "no-restricted-properties": [
        "error",
        {
          object: "process",
          property: "env",
          message: "Read the configuration from envServerSchema in src/envSchema.ts.",
        },
      ],
      ...rulesNotYetOn,
    },
  },
  {
    // envSchema.ts is where the environment is read. oboService.ts and LoggerService.ts do not read through it yet:
    // move their settings into the schema, then remove them here.
    files: [
      "src/envSchema.ts",
      "src/service/oboService.ts",
      "src/service/LoggerService.ts",
      // Sets the environment variables the tests run with.
      "test/env.setup.ts",
    ],
    rules: { "no-restricted-properties": "off" },
  },
  {
    files: ["src/**/*.test.ts"],
    rules: {
      // expect(mock.method) only reads the mock, it never calls the method without its object.
      "@typescript-eslint/unbound-method": "off",
      // Tests set environment variables to exercise the configuration.
      "no-restricted-properties": "off",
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
  },
);
