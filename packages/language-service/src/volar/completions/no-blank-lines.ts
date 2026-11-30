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

import type { CompletionItem, LanguageServicePlugin } from "@volar/language-service";
import { transformCompletions } from "./transform-completions";

/** A line holding nothing but spaces, up to (not including) the next line break. */
const BLANK_LINE = /\n[ \t]*(?=\n)/g;

/**
 * Wraps the YAML schema plugin so an insert has no blank lines.
 */
export function withNoBlankLines(plugin: LanguageServicePlugin): LanguageServicePlugin {
  return transformCompletions(plugin, (list) => ({ ...list, items: list.items.map(compacted) }));
}

function compacted(item: CompletionItem): CompletionItem {
  const { textEdit, insertText } = item;
  return {
    ...item,
    ...(textEdit
      ? { textEdit: { ...textEdit, newText: textEdit.newText.replace(BLANK_LINE, "") } }
      : {}),
    ...(insertText === undefined ? {} : { insertText: insertText.replace(BLANK_LINE, "") }),
  };
}
