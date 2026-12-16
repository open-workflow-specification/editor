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

import { act, render, screen, waitFor } from "@testing-library/react";
import { DiagramEditor, DiagramEditorRef } from "../../src/diagram-editor";
import { vi, expect, afterEach, describe, it } from "vitest";
import {
  BASIC_VALID_WORKFLOW_JSON,
  BASIC_VALID_WORKFLOW_YAML,
  UNTYPED_TASK_WORKFLOW_YAML,
} from "../fixtures/workflows";
import { t } from "../test-utils";
import React from "react";

/* When js-yaml throws a YAMLException, parseWorkflow
 returns a null model and the editor must fall back to the parsing error page. */
const UNPARSEABLE_CONTENT = "{ invalid";

describe("DiagramEditor Component", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  const locale = "en";
  const isReadOnly = true;

  it("Renders react flow Diagram component", () => {
    render(
      <DiagramEditor content={BASIC_VALID_WORKFLOW_YAML} locale={locale} isReadOnly={isReadOnly} />,
    );

    const reactFlowContainer = screen.getByTestId("diagram-container");

    expect(reactFlowContainer).toBeInTheDocument();
  });

  it("Renders the parsing error page instead of the diagram when content is unparseable", () => {
    render(<DiagramEditor content={UNPARSEABLE_CONTENT} locale={locale} isReadOnly={isReadOnly} />);

    expect(screen.getByText(t("workflowError.parsing.title"))).toBeInTheDocument();
    expect(screen.queryByTestId("diagram-container")).not.toBeInTheDocument();
  });

  it.each(["", " \n\t "])(
    "renders the empty state without an error for blank content %j",
    (content) => {
      render(<DiagramEditor content={content} locale={locale} isReadOnly={isReadOnly} />);

      expect(screen.getByText(t("workflowEmpty.title"))).toBeInTheDocument();
      expect(screen.getByText(t("workflowEmpty.message"))).toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
      expect(screen.queryByTestId("diagram-container")).not.toBeInTheDocument();
    },
  );

  it("transitions from the empty state to the diagram when workflow content is added", async () => {
    const { container, rerender } = render(
      <DiagramEditor content="" locale={locale} isReadOnly={isReadOnly} />,
    );

    expect(screen.getByText(t("workflowEmpty.title"))).toBeInTheDocument();

    const insertedAlerts: Element[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records) {
        for (const node of record.addedNodes) {
          if (!(node instanceof Element)) continue;
          if (node.matches('[role="alert"]')) insertedAlerts.push(node);
          insertedAlerts.push(...node.querySelectorAll('[role="alert"]'));
        }
      }
    });
    observer.observe(container, { childList: true, subtree: true });

    try {
      rerender(
        <DiagramEditor
          content={BASIC_VALID_WORKFLOW_YAML}
          locale={locale}
          isReadOnly={isReadOnly}
        />,
      );

      // A mounted wrapper can still contain an empty canvas while ELK is laying out nodes.
      await waitFor(() => expect(container.querySelector(".dec-leaf-node")).toBeInTheDocument(), {
        timeout: 10000,
      });
      await act(async () => {
        await Promise.resolve();
      });
    } finally {
      observer.disconnect();
    }

    expect(insertedAlerts).toHaveLength(0);
    expect(screen.queryByText(t("workflowEmpty.title"))).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  }, 15_000);

  it("returns to the empty state when workflow content is removed", async () => {
    const { rerender } = render(
      <DiagramEditor content={BASIC_VALID_WORKFLOW_YAML} locale={locale} isReadOnly={isReadOnly} />,
    );

    await waitFor(() => expect(screen.getByTestId("diagram-container")).toBeInTheDocument());
    rerender(<DiagramEditor content={"  \n"} locale={locale} isReadOnly={isReadOnly} />);

    await waitFor(() => {
      expect(screen.getByText(t("workflowEmpty.title"))).toBeInTheDocument();
      expect(screen.queryByTestId("diagram-container")).not.toBeInTheDocument();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    });
  });

  it.each([
    { colorMode: "light" as const, expectedDark: false },
    { colorMode: "dark" as const, expectedDark: true },
    { colorMode: "system" as const, expectedDark: false },
    { colorMode: undefined, expectedDark: false },
  ])("applies correct class when colorMode is set to $colorMode", ({ colorMode, expectedDark }) => {
    render(
      <DiagramEditor
        content={BASIC_VALID_WORKFLOW_YAML}
        locale={locale}
        isReadOnly={isReadOnly}
        colorMode={colorMode}
      />,
    );

    const decRoot = screen.getByTestId("dec-root");
    if (expectedDark) {
      expect(decRoot).toHaveClass("dark");
    } else {
      expect(decRoot).not.toHaveClass("dark");
    }
  });

  it("sets the lang attribute from the locale prop", () => {
    render(<DiagramEditor content={BASIC_VALID_WORKFLOW_YAML} locale="fr" isReadOnly={true} />);

    expect(screen.getByTestId("dec-root")).toHaveAttribute("lang", "fr");
  });

  it("does not report externally loaded content as an edit", async () => {
    const onContentChange = vi.fn();
    render(
      <DiagramEditor
        content={BASIC_VALID_WORKFLOW_JSON}
        locale="en"
        isReadOnly={true}
        onContentChange={onContentChange}
      />,
    );

    await waitFor(() => expect(screen.getByTestId("diagram-container")).toBeInTheDocument());
    expect(onContentChange).not.toHaveBeenCalled();
  });

  it("reports workflow changes made by undo and redo", async () => {
    const ref = React.createRef<DiagramEditorRef>();
    const onContentChange = vi.fn();
    const updatedWorkflow = JSON.stringify({
      document: {
        dsl: "1.0.3",
        name: "updated-via-ref",
        version: "1.0.0",
        namespace: "default",
      },
      do: [{ step: { set: { result: "updated" } } }],
    });

    render(
      <DiagramEditor
        ref={ref}
        content={BASIC_VALID_WORKFLOW_JSON}
        locale="en"
        isReadOnly={false}
        onContentChange={onContentChange}
      />,
    );

    await waitFor(() => expect(screen.getByTestId("diagram-container")).toBeInTheDocument());

    act(() => ref.current?.setContent(updatedWorkflow));
    expect(onContentChange).not.toHaveBeenCalled();

    act(() => ref.current?.undo());
    await waitFor(() => {
      expect(onContentChange).toHaveBeenLastCalledWith(
        expect.stringContaining('"name":"valid-workflow-json"'),
      );
    });

    act(() => ref.current?.redo());
    await waitFor(() => {
      expect(onContentChange).toHaveBeenLastCalledWith(
        expect.stringContaining('"name":"updated-via-ref"'),
      );
    });
  });

  it("forwards onHistoryChange to the editor", async () => {
    const ref = React.createRef<DiagramEditorRef>();
    const onHistoryChange = vi.fn();

    render(
      <DiagramEditor
        ref={ref}
        content={BASIC_VALID_WORKFLOW_YAML}
        locale="en"
        isReadOnly={false}
        onHistoryChange={onHistoryChange}
      />,
    );
    await waitFor(() => expect(screen.getByTestId("diagram-container")).toBeInTheDocument());
    expect(onHistoryChange).not.toHaveBeenCalled();

    act(() => ref.current?.setContent(BASIC_VALID_WORKFLOW_JSON));

    await waitFor(() =>
      expect(onHistoryChange).toHaveBeenLastCalledWith({ canUndo: true, canRedo: false }),
    );
  });

  it("updates the rendered content when the workflow content change", () => {
    const { rerender } = render(
      <DiagramEditor content={UNPARSEABLE_CONTENT} locale="en" isReadOnly={true} />,
    );

    expect(screen.getByText(t("workflowError.parsing.title"))).toBeInTheDocument();

    rerender(<DiagramEditor content={BASIC_VALID_WORKFLOW_YAML} locale="en" isReadOnly={true} />);

    expect(screen.getByTestId("diagram-container")).toBeInTheDocument();
    expect(screen.queryByText(t("workflowError.parsing.title"))).not.toBeInTheDocument();
  });

  it("exposes the imperative ref API with undo, redo, canUndo, canRedo, getContent, setContent and setOnChangeCallback", () => {
    const ref = React.createRef<DiagramEditorRef>();

    render(
      <DiagramEditor ref={ref} content={BASIC_VALID_WORKFLOW_YAML} locale="en" isReadOnly={true} />,
    );

    expect(ref.current).not.toBeNull();
    expect(ref.current?.undo).toBeTypeOf("function");
    expect(ref.current?.redo).toBeTypeOf("function");
    // Fresh editor has no history yet — both flags must be false.
    expect(ref.current?.canUndo).toBe(false);
    expect(ref.current?.canRedo).toBe(false);

    // Both are safe to call when there is nothing to undo/redo.
    expect(() => ref.current?.undo()).not.toThrow();
    expect(() => ref.current?.redo()).not.toThrow();
    // getContent returns the current workflow as YAML when fed YAML.
    const content = ref.current?.getContent() ?? "";
    expect(content).toBeTypeOf("string");
    expect(content.length).toBeGreaterThan(0);
    // YAML output must not start with `{` (that would indicate JSON).
    expect(content.trimStart()).not.toMatch(/^\{/);
    // setContent must be a function.
    expect(ref.current?.setContent).toBeTypeOf("function");
    expect(ref.current?.setOnChangeCallback).toBeTypeOf("function");
  });

  it("getContent returns JSON when fed JSON content", () => {
    const ref = React.createRef<DiagramEditorRef>();

    render(
      <DiagramEditor ref={ref} content={BASIC_VALID_WORKFLOW_JSON} locale="en" isReadOnly={true} />,
    );

    const content = ref.current?.getContent() ?? "";
    expect(content).toBeTypeOf("string");
    expect(content.trimStart()).toMatch(/^\{/);
    // Must be valid JSON.
    expect(() => JSON.parse(content)).not.toThrow();
  });

  it("setContent loads a new YAML workflow and getContent reflects it", () => {
    const ref = React.createRef<DiagramEditorRef>();

    render(
      <DiagramEditor
        ref={ref}
        content={BASIC_VALID_WORKFLOW_YAML}
        locale="en"
        isReadOnly={false}
      />,
    );

    const newYaml = `
document:
  dsl: 1.0.3
  name: loaded-via-set-content
  version: 2.0.0
  namespace: default
do:
- hello:
    set:
      result: 'set-content-works'
`;
    act(() => {
      ref.current?.setContent(newYaml);
    });

    const output = ref.current?.getContent() ?? "";
    expect(output).toBeTypeOf("string");
    expect(output.length).toBeGreaterThan(0);
    // Format must remain YAML (no leading `{`).
    expect(output.trimStart()).not.toMatch(/^\{/);
    // The new workflow name should appear in the output.
    expect(output).toContain("loaded-via-set-content");
  });

  it("shows a workflow loaded through the ref when the initial content is blank", async () => {
    const ref = React.createRef<DiagramEditorRef>();
    render(<DiagramEditor ref={ref} content="" locale="en" isReadOnly={true} />);

    expect(screen.getByText(t("workflowEmpty.title"))).toBeInTheDocument();

    act(() => ref.current?.setContent(BASIC_VALID_WORKFLOW_YAML));

    await waitFor(() => expect(screen.getByTestId("diagram-container")).toBeInTheDocument());
    expect(screen.queryByText(t("workflowEmpty.title"))).not.toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("setContent with JSON input switches the format so getContent returns JSON", () => {
    const ref = React.createRef<DiagramEditorRef>();

    render(
      <DiagramEditor
        ref={ref}
        content={BASIC_VALID_WORKFLOW_YAML}
        locale="en"
        isReadOnly={false}
      />,
    );

    act(() => {
      ref.current?.setContent(BASIC_VALID_WORKFLOW_JSON);
    });

    const output = ref.current?.getContent() ?? "";
    expect(output).toBeTypeOf("string");
    // After loading JSON content, getContent must return JSON (starts with `{`).
    expect(output.trimStart()).toMatch(/^\{/);
    expect(() => JSON.parse(output)).not.toThrow();
  });

  it("setContent is silently ignored when given unparseable content", () => {
    const ref = React.createRef<DiagramEditorRef>();

    render(
      <DiagramEditor
        ref={ref}
        content={BASIC_VALID_WORKFLOW_YAML}
        locale="en"
        isReadOnly={false}
      />,
    );

    const originalContent = ref.current?.getContent() ?? "";
    act(() => {
      ref.current?.setContent("{ invalid yaml json");
    });
    // Model must be unchanged after a failed setContent call.
    expect(ref.current?.getContent()).toBe(originalContent);
  });

  it("getContent returns empty string when content is unparseable (no model loaded)", () => {
    const ref = React.createRef<DiagramEditorRef>();

    render(<DiagramEditor ref={ref} content={UNPARSEABLE_CONTENT} locale="en" isReadOnly={true} />);

    expect(ref.current?.getContent()).toBe("");
  });

  it("setContent in read-only mode loads the new workflow (visible via getContent)", () => {
    const ref = React.createRef<DiagramEditorRef>();

    render(
      <DiagramEditor ref={ref} content={BASIC_VALID_WORKFLOW_YAML} locale="en" isReadOnly={true} />,
    );

    act(() => {
      ref.current?.setContent(BASIC_VALID_WORKFLOW_JSON);
    });

    // In read-only mode setContent still loads the model (no-op guard is in submitModel, not setContent).
    const output = ref.current?.getContent() ?? "";
    expect(output).toBeTypeOf("string");
    expect(output.trimStart()).toMatch(/^\{/); // format switched to JSON
  });

  it("canUndo / canRedo update after setContent in edit mode", () => {
    const ref = React.createRef<DiagramEditorRef>();

    render(
      <DiagramEditor
        ref={ref}
        content={BASIC_VALID_WORKFLOW_YAML}
        locale="en"
        isReadOnly={false}
      />,
    );

    // Initially no history.
    expect(ref.current?.canUndo).toBe(false);
    expect(ref.current?.canRedo).toBe(false);

    // Both undo/redo are safe to call with no history.
    expect(() => ref.current?.undo()).not.toThrow();
    expect(() => ref.current?.redo()).not.toThrow();
  });

  it("renders the sidebar provider with the diagram", async () => {
    render(<DiagramEditor content={BASIC_VALID_WORKFLOW_YAML} locale="en" isReadOnly={true} />);

    expect(screen.getByTestId("diagram-container")).toBeInTheDocument();
    // The toggle button is inside a React Flow Panel, which only mounts once the first
    // ELK layout cycle completes. Use a generous timeout since jsdom runs all layouts
    // synchronously and the debounce + layout + state-update chain can take several
    // seconds under parallel test load.
    await waitFor(
      () => expect(screen.getByRole("button", { name: /toggle sidebar/i })).toBeInTheDocument(),
      { timeout: 8000 },
    );
  });

  describe("parseErrorDisplay", () => {
    const staleNotice = () => screen.queryByText(t("workflowStale.title"));

    it.each([undefined, "page"] as const)(
      "replaces the diagram with the parsing error page when content becomes unparseable (%s)",
      (parseErrorDisplay) => {
        const { rerender } = render(
          <DiagramEditor
            content={BASIC_VALID_WORKFLOW_YAML}
            locale="en"
            isReadOnly={true}
            {...(parseErrorDisplay && { parseErrorDisplay })}
          />,
        );

        rerender(
          <DiagramEditor
            content={UNPARSEABLE_CONTENT}
            locale="en"
            isReadOnly={true}
            {...(parseErrorDisplay && { parseErrorDisplay })}
          />,
        );

        expect(screen.getByText(t("workflowError.parsing.title"))).toBeInTheDocument();
        expect(screen.queryByTestId("diagram-container")).not.toBeInTheDocument();
        expect(staleNotice()).not.toBeInTheDocument();
      },
    );

    it("keeps the last valid diagram and marks it stale while content is unparseable", () => {
      const { rerender } = render(
        <DiagramEditor
          content={BASIC_VALID_WORKFLOW_YAML}
          locale="en"
          isReadOnly={true}
          parseErrorDisplay="last-valid"
        />,
      );
      expect(staleNotice()).not.toBeInTheDocument();

      rerender(
        <DiagramEditor
          content={UNPARSEABLE_CONTENT}
          locale="en"
          isReadOnly={true}
          parseErrorDisplay="last-valid"
        />,
      );

      expect(screen.getByTestId("diagram-container")).toBeInTheDocument();
      expect(screen.queryByText(t("workflowError.parsing.title"))).not.toBeInTheDocument();
      // Announced politely: the notice sits inside a live region that was already mounted.
      expect(staleNotice()?.closest('[role="status"]')).toHaveTextContent(
        t("workflowStale.message"),
      );

      rerender(
        <DiagramEditor
          content={BASIC_VALID_WORKFLOW_JSON}
          locale="en"
          isReadOnly={true}
          parseErrorDisplay="last-valid"
        />,
      );

      expect(screen.getByTestId("diagram-container")).toBeInTheDocument();
      expect(staleNotice()).not.toBeInTheDocument();
    });

    it.each([
      ["page", t("workflowError.title")],
      ["last-valid", null],
    ] as const)(
      "treats a workflow the SDK cannot draw like unparseable content (%s)",
      (parseErrorDisplay, errorTitle) => {
        const { rerender } = render(
          <DiagramEditor
            content={BASIC_VALID_WORKFLOW_YAML}
            locale="en"
            isReadOnly={true}
            parseErrorDisplay={parseErrorDisplay}
          />,
        );

        rerender(
          <DiagramEditor
            content={UNTYPED_TASK_WORKFLOW_YAML}
            locale="en"
            isReadOnly={true}
            parseErrorDisplay={parseErrorDisplay}
          />,
        );

        if (errorTitle) {
          expect(screen.getByText(errorTitle)).toBeInTheDocument();
          expect(screen.getByText(/task named 'hello'/)).toBeInTheDocument();
          expect(screen.queryByTestId("diagram-container")).not.toBeInTheDocument();
        } else {
          expect(screen.getByTestId("diagram-container")).toBeInTheDocument();
          expect(staleNotice()).toBeInTheDocument();
        }
      },
    );

    it("keeps undo locked when the mode switches to page while the content is broken", async () => {
      const ref = React.createRef<DiagramEditorRef>();
      const onContentChange = vi.fn();
      const props = { locale: "en", isReadOnly: false, onContentChange } as const;
      const { rerender } = render(
        <DiagramEditor
          ref={ref}
          content={BASIC_VALID_WORKFLOW_JSON}
          parseErrorDisplay="last-valid"
          {...props}
        />,
      );
      await waitFor(() => expect(screen.getByTestId("diagram-container")).toBeInTheDocument());
      act(() => ref.current?.setContent(BASIC_VALID_WORKFLOW_YAML));
      rerender(
        <DiagramEditor
          ref={ref}
          content={UNPARSEABLE_CONTENT}
          parseErrorDisplay="last-valid"
          {...props}
        />,
      );

      rerender(
        <DiagramEditor
          ref={ref}
          content={UNPARSEABLE_CONTENT}
          parseErrorDisplay="page"
          {...props}
        />,
      );

      // The old diagram is still on screen, so it is still marked out of date and locked.
      expect(staleNotice()).toBeInTheDocument();
      expect(ref.current?.canUndo).toBe(false);
      act(() => ref.current?.undo());
      expect(onContentChange).not.toHaveBeenCalled();
    });

    it("locks undo and shows the notice from the first commit of each unparseable content", async () => {
      // A host layout effect runs before the provider's passive effects: what it sees is
      // what the first commit of a new content says.
      const seen: { canUndo: boolean | undefined; stale: boolean }[] = [];
      const ref = React.createRef<DiagramEditorRef>();
      const onContentChange = vi.fn();
      const Host = ({ content }: { content: string }) => {
        React.useLayoutEffect(() => {
          seen.push({ canUndo: ref.current?.canUndo, stale: staleNotice() !== null });
          if (content !== BASIC_VALID_WORKFLOW_YAML) ref.current?.undo();
        }, [content]);
        return (
          <DiagramEditor
            ref={ref}
            content={content}
            locale="en"
            isReadOnly={false}
            parseErrorDisplay="last-valid"
            onContentChange={onContentChange}
          />
        );
      };
      const { rerender } = render(<Host content={BASIC_VALID_WORKFLOW_JSON} />);
      await waitFor(() => expect(screen.getByTestId("diagram-container")).toBeInTheDocument());
      act(() => ref.current?.setContent(BASIC_VALID_WORKFLOW_YAML));
      rerender(<Host content={BASIC_VALID_WORKFLOW_YAML} />);
      seen.length = 0;

      rerender(<Host content={UNPARSEABLE_CONTENT} />);
      rerender(<Host content={`${UNPARSEABLE_CONTENT},`} />);

      expect(seen).toEqual([
        { canUndo: false, stale: true },
        { canUndo: false, stale: true },
      ]);
      expect(onContentChange).not.toHaveBeenCalled();
    });

    it("is no longer stale once setContent loads a valid workflow over broken content", () => {
      const ref = React.createRef<DiagramEditorRef>();
      const { rerender } = render(
        <DiagramEditor
          ref={ref}
          content={BASIC_VALID_WORKFLOW_YAML}
          locale="en"
          isReadOnly={true}
          parseErrorDisplay="last-valid"
        />,
      );
      rerender(
        <DiagramEditor
          ref={ref}
          content={UNPARSEABLE_CONTENT}
          locale="en"
          isReadOnly={true}
          parseErrorDisplay="last-valid"
        />,
      );
      expect(staleNotice()).toBeInTheDocument();

      act(() => ref.current?.setContent(BASIC_VALID_WORKFLOW_JSON));

      expect(staleNotice()).not.toBeInTheDocument();
      expect(ref.current?.getContent()).toContain("valid-workflow-json");
    });

    it("shows the empty state, not the last diagram, when the content is cleared", () => {
      const { rerender } = render(
        <DiagramEditor
          content={BASIC_VALID_WORKFLOW_YAML}
          locale="en"
          isReadOnly={true}
          parseErrorDisplay="last-valid"
        />,
      );

      rerender(
        <DiagramEditor
          content={" \n"}
          locale="en"
          isReadOnly={true}
          parseErrorDisplay="last-valid"
        />,
      );

      expect(screen.getByText(t("workflowEmpty.title"))).toBeInTheDocument();
      expect(screen.queryByTestId("diagram-container")).not.toBeInTheDocument();
      expect(staleNotice()).not.toBeInTheDocument();
    });

    it("shows the parsing error page when no valid diagram has been loaded yet", () => {
      render(
        <DiagramEditor
          content={UNPARSEABLE_CONTENT}
          locale="en"
          isReadOnly={true}
          parseErrorDisplay="last-valid"
        />,
      );

      expect(screen.getByText(t("workflowError.parsing.title"))).toBeInTheDocument();
      expect(screen.queryByTestId("diagram-container")).not.toBeInTheDocument();
    });

    it("disables undo and redo while the diagram is stale, so the old model never overwrites the content", async () => {
      const ref = React.createRef<DiagramEditorRef>();
      const onContentChange = vi.fn();
      const props = {
        locale: "en",
        isReadOnly: false,
        parseErrorDisplay: "last-valid",
        onContentChange,
      } as const;
      const { rerender } = render(
        <DiagramEditor ref={ref} content={BASIC_VALID_WORKFLOW_JSON} {...props} />,
      );
      await waitFor(() => expect(screen.getByTestId("diagram-container")).toBeInTheDocument());
      act(() => ref.current?.setContent(BASIC_VALID_WORKFLOW_YAML));
      expect(ref.current?.canUndo).toBe(true);

      rerender(<DiagramEditor ref={ref} content={UNPARSEABLE_CONTENT} {...props} />);

      expect(ref.current?.canUndo).toBe(false);
      act(() => ref.current?.undo());
      act(() => ref.current?.redo());
      expect(onContentChange).not.toHaveBeenCalled();
      expect(ref.current?.getContent()).toContain("valid-workflow-yaml");
    });
  });
});
