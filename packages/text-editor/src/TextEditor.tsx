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
import * as monaco from "monaco-editor/editor";
import "monaco-editor/features/register.all";
import { jsonDefaults } from "monaco-editor/languages/features/json/register";
import "monaco-editor/languages/definitions/yaml/register";
import { useResolvedColorMode } from "@openworkflowspec/core";
import { createTextEditorLanguageService } from "./language-service";
import { defineMonacoThemes, MONACO_THEME_NAMES } from "./monacoThemes";
import { registerYamlEnterRules } from "./yamlEnterRules";
import type { ColorMode } from "@openworkflowspec/core";
import "./TextEditor.css";

jsonDefaults.setModeConfiguration({
  tokens: true,
  colors: false,
  completionItems: false,
  hovers: false,
  documentSymbols: false,
  documentFormattingEdits: false,
  documentRangeFormattingEdits: false,
  diagnostics: false,
  foldingRanges: false,
  selectionRanges: false,
});

registerYamlEnterRules(monaco.languages);

export type TextEditorLanguage = "json" | "yaml";

export type TextEditorProps = {
  content: string;
  language: TextEditorLanguage;
  createLanguageServiceWorker: () => Worker;
  onLanguageServiceReady?: () => void;
  onContentChange?: (content: string) => void;
  isReadOnly?: boolean;
  colorMode?: ColorMode;
  ariaLabel?: string;
};

export const TextEditor = ({
  content,
  language,
  createLanguageServiceWorker,
  onLanguageServiceReady,
  onContentChange,
  isReadOnly = false,
  colorMode = "system",
  ariaLabel = "Workflow source editor",
}: TextEditorProps) => {
  const resolvedColorMode = useResolvedColorMode(colorMode);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const editorRef = React.useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const isApplyingExternalContentRef = React.useRef(false);

  React.useEffect(() => {
    if (!containerRef.current) {
      return;
    }

    const model = monaco.editor.createModel(
      content,
      language,
      monaco.Uri.parse(`inmemory://openworkflow/workflow.${language}`),
    );

    defineMonacoThemes();

    const editor = monaco.editor.create(containerRef.current, {
      model,
      readOnly: isReadOnly,
      ariaLabel,
      codeLens: !isReadOnly,
      automaticLayout: true,
      renderLineHighlight: "none",
      theme: MONACO_THEME_NAMES[resolvedColorMode],
    });

    const languageService = createTextEditorLanguageService(
      model,
      createLanguageServiceWorker,
      onLanguageServiceReady,
    );

    editorRef.current = editor;

    return () => {
      languageService.dispose();
      editor.dispose();
      model.dispose();
      editorRef.current = null;
    };

    // Recreate Monaco and its language service only when the language changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language]);

  React.useEffect(() => {
    editorRef.current?.updateOptions({ ariaLabel });
  }, [ariaLabel]);

  React.useEffect(() => {
    const editor = editorRef.current;

    if (!editor || !onContentChange) {
      return;
    }

    const disposable = editor.onDidChangeModelContent(() => {
      if (!isApplyingExternalContentRef.current) {
        onContentChange(editor.getValue());
      }
    });

    return () => disposable.dispose();
  }, [onContentChange, language]);

  // A layout effect runs in the same task as the render, so no keystroke lands in between.
  React.useLayoutEffect(() => {
    const editor = editorRef.current;

    if (!editor || editor.getValue() === content) {
      return;
    }

    isApplyingExternalContentRef.current = true;
    editor.setValue(content);
    isApplyingExternalContentRef.current = false;
  }, [content]);

  React.useEffect(() => {
    const editor = editorRef.current;
    if (!editor) {
      return;
    }

    editor.updateOptions({ readOnly: isReadOnly, codeLens: !isReadOnly });
  }, [isReadOnly]);

  React.useEffect(() => {
    if (!editorRef.current) {
      return;
    }

    monaco.editor.setTheme(MONACO_THEME_NAMES[resolvedColorMode]);
  }, [resolvedColorMode]);

  return (
    <div
      data-testid="text-editor-container"
      className="ows-text-editor"
      ref={containerRef}
      style={{ width: "100%", height: "100%" }}
    />
  );
};
