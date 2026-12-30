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

  it("keeps conditional and loop expressions evaluable in both formats", () => {
    const conditionalTask = WORKFLOW_TEMPLATES.find(
      (template) => template.id === "conditional-task",
    );
    const forEach = WORKFLOW_TEMPLATES.find((template) => template.id === "for");
    const conditionalJson = JSON.parse(conditionalTask?.json ?? "null");
    const forEachJson = JSON.parse(forEach?.json ?? "null");

    expect(conditionalTask?.yaml).toContain("if: ${ .customer.age < 18 }");
    expect(conditionalTask?.yaml).toContain("customer: ${ .customer }");
    expect(conditionalTask?.yaml).toContain("bet: ${ .bet }");
    expect(conditionalJson.do[0].raiseErrorIfUnderage.if).toBe("${ .customer.age < 18 }");
    expect(conditionalJson.do[1].placeBet.with.body.customer).toBe("${ .customer }");
    expect(conditionalJson.do[1].placeBet.with.body.bet).toBe("${ .bet }");

    expect(forEach?.yaml).toContain("in: ${ .pets }");
    expect(forEach?.yaml).toContain("while: ${ .vet != null }");
    expect(forEach?.yaml).toContain("as: '${ .pets + [{ \"id\": $pet.id }] }'");
    expect(forEachJson.do[0].checkup.for.in).toBe("${ .pets }");
    expect(forEachJson.do[0].checkup.while).toBe("${ .vet != null }");
    expect(forEachJson.do[0].checkup.do[0].waitForCheckup.output.as).toBe(
      '${ .pets + [{ "id": $pet.id }] }',
    );
  });
});
