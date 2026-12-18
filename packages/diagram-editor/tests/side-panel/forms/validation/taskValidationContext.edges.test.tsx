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
import { act, renderHook } from "@testing-library/react";
import {
  INITIAL_TASK_VALIDATION_STATE,
  useTaskValidation,
} from "../../../../src/side-panel/forms/validation/taskValidationContext";
import { emptyValidationResult } from "../../../../src/side-panel/forms/validation/taskLevelValidation";

describe("useTaskValidation outside a provider", () => {
  it("exposes no-op callbacks that leave the fallback state untouched", () => {
    const baseline = structuredClone(INITIAL_TASK_VALIDATION_STATE);
    const { result } = renderHook(() => useTaskValidation());
    const callbacks = [
      () =>
        result.current.recordValidationResult({
          ...emptyValidationResult(),
          fieldErrors: { name: "Required" },
        }),
      () => result.current.recordFieldError("name", "Required"),
      () => result.current.clearFieldErrors(["name"]),
      () => result.current.resetValidation(),
    ];
    for (const callback of callbacks) {
      act(callback);
      expect(result.current.taskValidation).toEqual(baseline);
      expect(result.current.errorCount).toBe(0);
    }
  });
});
