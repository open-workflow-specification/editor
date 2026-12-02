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

import type {
  CompletionItem,
  CompletionItemKind,
  CompletionList,
  Diagnostic,
  LanguageServicePlugin,
} from "@volar/language-service";
import { TextDocument } from "vscode-languageserver-textdocument";
import { ownerKeyAt, type OwnerKey } from "../cursor-owner";
import { offersTaskTypes } from "./task-types-first";
import { transformCompletions, type CompletionSite } from "./transform-completions";

/** The schema validators' wording (yaml-language-server and vscode-json-languageservice agree). */
const MISSING_PROPERTY = /^Missing property "(.+)"\.$/;

/** LSP `CompletionItemKind.Class`: what the YAML service gives a schema option's template. */
const OPTION_TEMPLATE_KIND: typeof CompletionItemKind.Class = 7;

/**
 * Wraps a schema plugin to list missing required fields first, marked "required"
 * Uses schema validation diagnostics (e.g., "Missing property 'with'") to identify
 * which fields are required. Skips marking when multiple schema options exist
 * (like choosing a task type or run option), since those represent choices rather than requirements.
 * YAML only: the JSON service gives no sign of those options (`run` would mark `container`).
 */
export function withRequiredFieldsFirst(plugin: LanguageServicePlugin): LanguageServicePlugin {
  return transformCompletions(plugin, async (list, site) => {
    if (offersTaskTypes(list) || offersOptions(list.items)) return list;
    // Validation is the expensive part; a cancelled list is never shown.
    if (site.token.isCancellationRequested) return list;
    const required = await missingRequiredAt(site);
    return required.size > 0 ? requiredFirst(list, required) : list;
  });
}

/** The required keys the object at the cursor lacks, as its schema validation reports them. */
async function missingRequiredAt({
  document,
  position,
  instance,
  token,
}: CompletionSite): Promise<Set<string>> {
  const text = document.getText();
  const owner = ownerKeyAt(text, document.offsetAt(position));
  if (!owner) return new Set();
  const validated = owner.empty ? withEmptyObject(document, text, owner) : document;
  if (!validated) return new Set();
  const diagnostics: Diagnostic[] = (await instance.provideDiagnostics?.(validated, token)) ?? [];
  const names = diagnostics.flatMap((diagnostic) => {
    if (validated.offsetAt(diagnostic.range.start) !== owner.keyStart) return [];
    // Volar's `message` may also be MarkupContent; the schema services give a string.
    const message = typeof diagnostic.message === "string" ? diagnostic.message : "";
    const name = MISSING_PROPERTY.exec(message)?.[1];
    return name ? [name] : [];
  });
  return new Set(names);
}

/**
 * The last version given to a copy. The YAML service caches a parse by URI until the version
 * changes, and two requests on one unedited document fill different keys, so each copy needs
 * its own.
 */
let copyVersion = 0;

/**
 * Creates a copy of the document with `{}` inserted as the owner's value.
 * This forces the validator to report missing fields instead of "wrong type".
 */
function withEmptyObject(
  document: TextDocument,
  text: string,
  owner: OwnerKey,
): TextDocument | undefined {
  const colon = text.indexOf(":", owner.keyEnd);
  if (colon === -1) return undefined;
  const uri = document.uri.replace(/(\.[^./]*)?$/, (extension) => `.required-fields${extension}`);
  const filled = `${text.slice(0, colon + 1)} {}${text.slice(owner.typedEnd ?? colon + 1)}`;
  copyVersion += 1;
  return TextDocument.create(uri, document.languageId, copyVersion, filled);
}

/**
 * Whether the YAML service offers schema options: several option templates (`RunContainer`,
 * `RunScript`…) or one key several times (each `call` option's `with`, for a task with no type).
 */
function offersOptions(items: CompletionItem[]): boolean {
  const templates = items.filter((item) => item.kind === OPTION_TEMPLATE_KIND).length;
  const labels = items.map((item) => item.label);
  return templates >= 2 || new Set(labels).size < labels.length;
}

/**
 * Required keys first, labelled "<key> (required)".
 */
function requiredFirst(list: CompletionList, required: Set<string>): CompletionList {
  return {
    ...list,
    items: list.items.map((item): CompletionItem => {
      const sorted = {
        ...item,
        sortText: `${required.has(item.label) ? 0 : 1}${item.sortText ?? item.label}`,
      };
      if (!required.has(item.label)) return sorted;
      return {
        ...sorted,
        label: `${item.label} (required)`,
        filterText: item.filterText ?? item.label,
        ...(item.textEdit || item.insertText !== undefined ? {} : { insertText: item.label }),
      };
    }),
  };
}
