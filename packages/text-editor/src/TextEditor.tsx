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
import { WORKFLOW_TEMPLATES } from "@openworkflowspec/language-service";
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
  const templateSearchRef = React.useRef<HTMLInputElement>(null);
  const [isTemplatePickerOpen, setIsTemplatePickerOpen] = React.useState(false);
  const [templateSearch, setTemplateSearch] = React.useState("");
  const filteredTemplates = React.useMemo(() => {
    const query = templateSearch.trim().toLocaleLowerCase();
    return WORKFLOW_TEMPLATES.filter(
      (template) =>
        !query ||
        template.name.toLocaleLowerCase().includes(query) ||
        template.category.toLocaleLowerCase().includes(query),
    );
  }, [templateSearch]);
  const templateGroups = React.useMemo(() => {
    const groups = new Map<string, typeof filteredTemplates>();
    for (const template of filteredTemplates) {
      const group = groups.get(template.category) ?? [];
      group.push(template);
      groups.set(template.category, group);
    }
    return [...groups.entries()];
  }, [filteredTemplates]);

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
      () => setIsTemplatePickerOpen(true),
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
    if (isTemplatePickerOpen) {
      templateSearchRef.current?.focus();
    }
  }, [isTemplatePickerOpen]);

  React.useEffect(() => {
    if (!isTemplatePickerOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsTemplatePickerOpen(false);
        setTemplateSearch("");
        editorRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isTemplatePickerOpen]);

  const selectTemplate = (template: (typeof WORKFLOW_TEMPLATES)[number]) => {
    const model = editorRef.current?.getModel();
    if (!model || isReadOnly) return;
    if (model.getValue().trim().length > 0) {
      setIsTemplatePickerOpen(false);
      setTemplateSearch("");
      editorRef.current?.focus();
      return;
    }
    const templateContent = language === "json" ? template.json : template.yaml;
    model.pushEditOperations(
      null,
      [{ range: model.getFullModelRange(), text: templateContent }],
      () => null,
    );
    setIsTemplatePickerOpen(false);
    setTemplateSearch("");
    editorRef.current?.focus();
  };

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
      className={`ows-text-editor${resolvedColorMode === "dark" ? " ows-text-editor--dark" : ""}`}
      ref={containerRef}
      style={{ width: "100%", height: "100%" }}
    >
      {isTemplatePickerOpen && (
        <div
          className="ows-text-editor__template-picker"
          role="dialog"
          aria-label="Choose a workflow template"
        >
          <div className="ows-text-editor__template-header">
            <label htmlFor="ows-workflow-template-search">Choose a workflow template</label>
            <button
              type="button"
              className="ows-text-editor__template-close"
              aria-label="Close template picker"
              onClick={() => {
                setIsTemplatePickerOpen(false);
                setTemplateSearch("");
                editorRef.current?.focus();
              }}
            >
              ×
            </button>
          </div>
          <input
            ref={templateSearchRef}
            id="ows-workflow-template-search"
            className="ows-text-editor__template-search"
            type="search"
            placeholder="Search templates"
            value={templateSearch}
            onChange={(event) => setTemplateSearch(event.target.value)}
          />
          <div className="ows-text-editor__template-results">
            {templateGroups.length === 0 ? (
              <div className="ows-text-editor__template-empty">No matching templates</div>
            ) : (
              templateGroups.map(([category, templatesInCategory]) => (
                <section key={category} className="ows-text-editor__template-group">
                  <h3>{category}</h3>
                  {templatesInCategory.map((template) => (
                    <button
                      key={template.id}
                      type="button"
                      className="ows-text-editor__template-option"
                      onClick={() => selectTemplate(template)}
                    >
                      {template.name}
                    </button>
                  ))}
                </section>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
};
