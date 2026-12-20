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

import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests-e2e",
  // Prevents a committed `test.only` from skipping the rest of the suite in CI.
  forbidOnly: !!process.env.CI,
  timeout: 60000,

  expect: {
    timeout: 30000,
  },

  use: {
    screenshot: "only-on-failure",
    video: "retain-on-failure",
    trace: "retain-on-failure",
    baseURL: "http://localhost:6006",
    permissions: ["clipboard-read", "clipboard-write"],
  },

  webServer: {
    command: "pnpm start",
    url: "http://localhost:6006",
    reuseExistingServer: !process.env.CI,
    timeout: 120 * 1000,
  },
});
