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

import type { Page } from "@playwright/test";
import type { DiagramEditorRef } from "../../src/diagram-editor/DiagramEditor";

declare global {
  interface Window {
    /** The editor ref the undo-redo story's toolbar publishes for console testing. */
    diagramEditorRef?: { current: DiagramEditorRef | null };
  }
}

/** The public `DiagramEditorRef` API, called on the ref the undo-redo story publishes. */
export type EditorApi = {
  readonly getContent: () => Promise<string>;
  readonly setContent: (content: string) => Promise<void>;
  readonly undo: () => Promise<void>;
  readonly redo: () => Promise<void>;
  readonly canUndo: () => Promise<boolean>;
};

/** Typed access to the editor ref; the ref is read in the page, where `window` holds it. */
export function editorApi(page: Page): EditorApi {
  return {
    getContent: () => page.evaluate(() => window.diagramEditorRef!.current!.getContent()),
    setContent: (content: string) =>
      page.evaluate((text: string) => window.diagramEditorRef!.current!.setContent(text), content),
    undo: () => page.evaluate(() => window.diagramEditorRef!.current!.undo()),
    redo: () => page.evaluate(() => window.diagramEditorRef!.current!.redo()),
    canUndo: () => page.evaluate(() => window.diagramEditorRef!.current!.canUndo),
  };
}
