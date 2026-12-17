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

import { act, render, screen } from "@testing-library/react";
import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DiagramEditor,
  type DiagramEditorProps,
  type DiagramEditorRef,
} from "../../src/diagram-editor";
import { BASIC_VALID_WORKFLOW_YAML } from "../fixtures/workflows";
import { t } from "../test-utils";

describe("DiagramEditor edge cases", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe("language prop", () => {
    it("serialises as JSON when language is json, even for YAML content", () => {
      const ref = React.createRef<DiagramEditorRef>();
      render(
        <DiagramEditor
          ref={ref}
          content={BASIC_VALID_WORKFLOW_YAML}
          language="json"
          locale="en"
          isReadOnly={true}
        />,
      );

      const content = ref.current?.getContent() ?? "";
      expect(JSON.parse(content)).toMatchObject({ document: { name: "valid-workflow-yaml" } });
    });

    it("keeps the detected YAML format when language is omitted", () => {
      const ref = React.createRef<DiagramEditorRef>();
      render(
        <DiagramEditor ref={ref} content={BASIC_VALID_WORKFLOW_YAML} locale="en" isReadOnly />,
      );

      const content = ref.current?.getContent() ?? "";
      expect(content).toContain("name: valid-workflow-yaml");
      expect(() => JSON.parse(content)).toThrow();
    });

    it("keeps the language after setContent with content in another format", () => {
      const ref = React.createRef<DiagramEditorRef>();
      render(
        <DiagramEditor
          ref={ref}
          content={BASIC_VALID_WORKFLOW_YAML}
          language="yaml"
          locale="en"
          isReadOnly
        />,
      );

      act(() =>
        ref.current?.setContent(
          JSON.stringify({
            document: { dsl: "1.0.3", name: "from-json", version: "1.0.0", namespace: "default" },
            do: [{ step1: { set: { a: 1 } } }],
          }),
        ),
      );

      expect(ref.current?.getContent()).toContain("name: from-json");
    });
  });

  describe("locale detection", () => {
    // `locale` is typed as required; a plain-JS host can still omit it.
    const withoutLocale = {
      content: BASIC_VALID_WORKFLOW_YAML,
      isReadOnly: true,
    } as DiagramEditorProps;

    it.each([
      { languages: ["en-GB"], label: "a supported browser language" },
      { languages: ["fr-FR"], label: "an unsupported browser language (fallback)" },
      { languages: [], label: "no browser languages (navigator.language)" },
    ])("resolves to en from $label when locale is omitted", ({ languages }) => {
      vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);

      render(<DiagramEditor {...withoutLocale} content="" />);

      expect(screen.getByTestId("dec-root")).toHaveAttribute("lang", "en");
      expect(screen.getByText(t("workflowEmpty.title"))).toBeInTheDocument();
    });
  });
});
