/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import js from "@eslint/js";
import { defineConfig } from "eslint/config";
import playwright from "eslint-plugin-playwright";
import globals from "globals";
import tseslint from "typescript-eslint";

// Rules of the presets that the code does not pass yet. Fix the findings of a rule, then remove it here.
const rulesNotYetOn = Object.fromEntries([].map((rule) => [rule, "off"]));

export default defineConfig(
  {
    ignores: ["playwright-report/**", "test-results/**", "node_modules/**"],
  },
  {
    files: ["**/*.ts"],
    extends: [
      js.configs.recommended,
      tseslint.configs.strictTypeChecked,
      tseslint.configs.stylisticTypeChecked,
      playwright.configs["flat/recommended"],
    ],
    languageOptions: {
      globals: globals.node,
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      "@typescript-eslint/consistent-type-definitions": ["error", "type"],
      "@typescript-eslint/restrict-template-expressions": ["error", { allowNumber: true }],
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      // Playwright fixtures use `({}, use)` when they need no other fixture.
      "no-empty-pattern": "off",
      eqeqeq: "error",
      // Jira ticket references belong in commit messages and pull request descriptions, not in code.
      "no-warning-comments": ["error", { terms: ["pz-", "pdct-"], location: "anywhere" }],
      "playwright/no-networkidle": "error",
      "playwright/no-nth-methods": "error",
      "playwright/no-raw-locators": "error",
      "playwright/no-wait-for-timeout": "error",
      ...rulesNotYetOn,
    },
  },
);
