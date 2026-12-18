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

import * as React from "react";
import { ReactFlowProvider } from "@xyflow/react";
import { Diagram } from "../react-flow/diagram/Diagram";
import { DiagramEditorContextProvider } from "../store/DiagramEditorContextProvider";
import { I18nProvider, detectLocale, useI18n } from "@openworkflowspec/i18n";
import { dictionaries } from "../i18n/locales";
import { useDiagramEditorContext } from "../store/DiagramEditorContext";
import { ParsingErrorPage } from "./error-pages/ParsingErrorPage";
import { StaleDiagramNotice } from "./StaleDiagramNotice";
import { ColorMode, ResolvedColorMode, useResolvedColorMode } from "@openworkflowspec/core";
import { SidebarProvider } from "@/components/ui/sidebar";
import { SidePanel } from "@/side-panel/SidePanel";
import { DiagramEditorErrorBoundary } from "./error-pages/DiagramEditorErrorBoundary";
import { EditSessionProvider } from "@/side-panel/EditSession";

/**
 * Imperative handle exposed by `DiagramEditor` via `ref`.
 *
 * Mount the editor with a ref and call these members programmatically:
 *
 * ```tsx
 * const editorRef = useRef<DiagramEditorRef>(null);
 * <DiagramEditor ref={editorRef} content={yaml} isReadOnly={false} locale="en" />
 * ```
 *
 * **`undo()` / `redo()`** — Step backward or forward through edit history.
 * Both are no-ops when there is nothing to undo or redo respectively.
 *
 * **`canUndo` / `canRedo`** — Plain boolean values (not reactive state).
 * To drive toolbar or menu items, use the `onHistoryChange` prop instead of
 * polling them.
 *
 * **`getContent()`** — Returns the current workflow serialised back to a
 * string. The format (YAML or JSON) tracks the most recently successfully
 * loaded content: it starts as the format of the initial `content` prop and
 * updates whenever `setContent()` loads a new string, so undo/redo always
 * round-trips in the format of the last successfully loaded content.
 * Returns `""` when no valid model has been loaded yet.
 *
 * **`setContent()`** — Loads a new workflow from a YAML or JSON string, as if
 * the `content` prop had changed.
 *
 * **`setOnChangeCallback()`** — Registers a function called after changes made
 * inside the editor, with the latest content.
 */
export type DiagramEditorRef = {
  /** Step back one history entry. No-op if there is nothing to undo. */
  undo: () => void;
  /** Step forward one history entry. No-op if there is nothing to redo. */
  redo: () => void;
  /** `true` when there is at least one past entry that can be undone. */
  canUndo: boolean;
  /** `true` when there is at least one future entry that can be redone. */
  canRedo: boolean;
  /**
   * Serialise the current model to a string in the format (YAML or JSON) of
   * the most recently successfully loaded content. Returns `""` when no model
   * is loaded.
   */
  getContent: () => string;
  /**
   * Load a new workflow from a YAML or JSON string, exactly as if the
   * `content` prop had been updated. The serialisation format is auto-detected
   * from the supplied string and preserved for subsequent `getContent()` calls.
   * Silently ignored when the string cannot be parsed.
   */
  setContent: (content: string) => void;
  /**
   * Register (or clear with `null` / `undefined`) a function called after every
   * change made inside the editor: side-panel edits, undo and redo. It is never
   * called for content that arrives through the `content` prop or
   * `setContent()`, so it is safe to call `setContent()` from inside it.
   * Replaces any previously registered callback. Errors thrown by the callback
   * never break the editor; they are rethrown asynchronously.
   */
  setOnChangeCallback: (callback: ((content: string) => void) | null | undefined) => void;
};

/** Whether the editor currently has history to step back or forward through. */
export type HistoryAvailability = {
  canUndo: boolean;
  canRedo: boolean;
};

export type DiagramEditorProps = {
  /**
   * The workflow definition to visualise, as a YAML or JSON string.
   * Updating this prop re-parses the workflow and, in edit mode, pushes a
   * new history entry if the model changed structurally.
   * The serialisation format is auto-detected on first load and preserved for
   * the lifetime of the component — see `getContent()` on `DiagramEditorRef`.
   */
  content: string;
  /** Language/serialization format to use instead of detecting it from `content`. */
  language?: "json" | "yaml";
  /**
   * When `true`, the diagram is read-only: no history is recorded, undo/redo
   * are no-ops, and `fitView` runs on every content change. When `false`
   * (edit mode), history is active and `fitView` runs only on first load.
   */
  isReadOnly: boolean;
  /**
   * BCP 47 locale tag. Controls the language used for aria-labels and any
   * localised text inside the editor.
   */
  locale: string;
  /**
   * Colour scheme. `"light"` | `"dark"` | `"system"` (default).
   * `"system"` follows the OS/browser preference via `prefers-color-scheme`.
   */
  colorMode?: ColorMode;
  /**
   * Called when an in-editor edit, undo, or redo changes the workflow.
   * Initial and externally supplied content changes do not trigger the callback.
   */
  onContentChange?: (content: string) => void;
  /**
   * Called whenever `canUndo` or `canRedo` changes, whatever caused it:
   * side-panel edits, undo, redo, `setContent()`, `content` prop updates or a
   * reset. Not called when the values are unchanged, and not called on mount
   * (both start as `false`).
   */
  onHistoryChange?: (state: HistoryAvailability) => void;
  /**
   * What the editor shows when `content` cannot be parsed (a YAML/JSON syntax error) or
   * cannot be drawn (e.g. a task with no type yet).
   *
   * - `"page"` (default): replace the diagram with the parsing error page.
   * - `"last-valid"`: keep showing the last diagram that parsed, with a notice that
   *   it is out of date. Undo and redo are disabled until the content parses again,
   *   so the old diagram is never written back over the host's content. Use this
   *   when the host already shows the syntax error itself, e.g. beside a text editor.
   *   With no valid diagram loaded yet, the error page is shown as in `"page"`.
   */
  parseErrorDisplay?: ParseErrorDisplay;
};

export type ParseErrorDisplay = "page" | "last-valid";

const DiagramEditorContent = ({
  diagramDivRef,
  colorMode,
  content,
}: {
  diagramDivRef: React.RefObject<HTMLDivElement | null>;
  colorMode: ResolvedColorMode;
  content: string;
}): React.JSX.Element => {
  const { model, processedContent, isContentStale } = useDiagramEditorContext();
  const { t } = useI18n();
  if (content.trim().length === 0 && model === null) {
    return (
      <div className="dec-empty-state">
        <div className="dec-empty-state__content">
          <h2 className="dec-empty-state__title">{t("workflowEmpty.title")}</h2>
          <p className="dec-empty-state__message">{t("workflowEmpty.message")}</p>
        </div>
      </div>
    );
  }
  if (model === null && processedContent !== content) {
    return (
      <div role="status" aria-busy="true" className="dec-loading-state">
        {t("workflowLoading")}
      </div>
    );
  }
  return model === null ? (
    <ParsingErrorPage />
  ) : (
    <>
      <Diagram divRef={diagramDivRef} colorMode={colorMode} />
      <StaleDiagramNotice isStale={isContentStale} />
    </>
  );
};

/**
 * Inner shell rendered inside I18nProvider so hooks like useI18n() are available.
 * Keeps the error boundary title translated without a render-prop indirection.
 */
const DiagramEditorBody = ({
  diagramDivRef,
  resolvedColorMode,
  props,
  editorRef,
}: {
  diagramDivRef: React.RefObject<HTMLDivElement | null>;
  resolvedColorMode: ResolvedColorMode;
  props: DiagramEditorProps;
  editorRef: React.ForwardedRef<DiagramEditorRef>;
}): React.JSX.Element => {
  const { t } = useI18n();
  const errorBoundaryProps = {
    title: t("workflowError.title"),
    message: t("workflowError.default"),
  };
  return (
    <DiagramEditorErrorBoundary {...errorBoundaryProps} resetKey={props.content}>
      <ReactFlowProvider>
        <DiagramEditorContextProvider
          ref={editorRef}
          content={props.content}
          isReadOnly={props.isReadOnly}
          locale={props.locale}
          {...(props.language && { language: props.language })}
          {...(props.onContentChange && { onContentChange: props.onContentChange })}
          {...(props.onHistoryChange && { onHistoryChange: props.onHistoryChange })}
          {...(props.parseErrorDisplay && { parseErrorDisplay: props.parseErrorDisplay })}
        >
          <SidebarProvider defaultOpen={false}>
            <EditSessionProvider>
              <div className="dec-diagram-content">
                <DiagramEditorContent
                  diagramDivRef={diagramDivRef}
                  colorMode={resolvedColorMode}
                  content={props.content}
                />
              </div>
              <SidePanel />
            </EditSessionProvider>
          </SidebarProvider>
        </DiagramEditorContextProvider>
      </ReactFlowProvider>
    </DiagramEditorErrorBoundary>
  );
};

export const DiagramEditor = React.forwardRef<DiagramEditorRef, DiagramEditorProps>(
  (props, ref) => {
    const diagramDivRef = React.useRef<HTMLDivElement | null>(null);
    const locale = React.useMemo(() => {
      const supportedLocales = Object.keys(dictionaries);
      return props.locale ?? detectLocale(supportedLocales);
    }, [props.locale]);
    const colorMode: ColorMode = props.colorMode ?? "system";
    const resolvedColorMode = useResolvedColorMode(colorMode);

    return (
      <div
        className={`dec-root${resolvedColorMode === "dark" ? " dark" : ""}`}
        lang={locale}
        data-testid={"dec-root"}
      >
        <I18nProvider locale={locale} dictionaries={dictionaries}>
          <DiagramEditorBody
            diagramDivRef={diagramDivRef}
            resolvedColorMode={resolvedColorMode}
            props={props}
            editorRef={ref}
          />
        </I18nProvider>
      </div>
    );
  },
);
