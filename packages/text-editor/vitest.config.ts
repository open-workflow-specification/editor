/*
 * Copyright 2021-Present The Open Workflow Specification Authors
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";

const dirname = import.meta.dirname ?? path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    globals: true,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          css: true,
          environment: "jsdom",
          setupFiles: ["./tests/setupTests.ts"],
          include: ["tests/**/*.test.ts", "tests/**/*.test.tsx"],
        },
      },
      {
        extends: true,
        plugins: [
          storybookTest({
            configDir: path.join(dirname, ".storybook"),
          }),
        ],
        // The language and editor workers' dependencies are only found once a story
        // starts a worker; Vite then re-optimises and reloads mid-run, and the story
        // fails with "Failed to fetch dynamically imported module". Optimise them up front.
        // Keep in step with the imports of src/worker/*.ts and packages/language-service/src.
        // language-service's own dependencies are not linked into this package (pnpm), so
        // they are named through it ("parent > dep"); a bare name fails to resolve.
        optimizeDeps: {
          include: [
            "@volar/monaco/worker",
            "monaco-editor/editor/editor.worker.js",
            "vscode-uri",
            "@openworkflowspec/language-service > @openworkflowspec/sdk",
            "@openworkflowspec/language-service > @volar/language-service",
            "@openworkflowspec/language-service > volar-service-json",
            "@openworkflowspec/language-service > volar-service-yaml",
            "@openworkflowspec/language-service > vscode-languageserver-textdocument",
            "@openworkflowspec/language-service > yaml",
          ],
        },
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({}),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
  },
});
