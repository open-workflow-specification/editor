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

import { renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { useDiagramEditorContext } from "../../src/store/DiagramEditorContext";

describe("useDiagramEditorContext", () => {
  it("throws when used outside a DiagramEditorContextProvider", () => {
    // React logs the render error before rethrowing it
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});

    expect(() => renderHook(() => useDiagramEditorContext())).toThrow(
      "useDiagramEditorContext must be used within a DiagramEditorContextProvider",
    );
    consoleError.mockRestore();
  });
});
