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

import { describe, expect, it } from "vitest";
import { WORKFLOW_TEMPLATES } from "../src/samples/workflow-templates";

describe("WORKFLOW_TEMPLATES", () => {
  it("strips story-specific YAML schema directives from inserted templates", () => {
    for (const template of WORKFLOW_TEMPLATES) {
      expect(template.yaml).not.toMatch(/^#\s*yaml-language-server:\s*\$schema=/m);
    }
  });
});
