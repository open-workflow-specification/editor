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
  Diagnostic,
  DiagnosticSeverity,
  LanguageServicePlugin,
  Position,
} from "@volar/language-service";
import { DslValidationError, validate } from "@openworkflowspec/sdk";
import {
  isAlias,
  isMap,
  isScalar,
  isSeq,
  parseDocument,
  type Document,
  type Node,
  type Pair,
  type Scalar,
  type YAMLMap,
} from "yaml";

// Typed against the LSP enum without importing its runtime (see SNIPPET_KIND in hello-world.ts).
const ERROR_SEVERITY: typeof DiagnosticSeverity.Error = 1;

type Range = readonly [start: number, end: number];

/**
 * Reports the SDK's `validate()` rules that the JSON schema can't express (its lifecycle hooks:
 * duplicate task names, the supported DSL range), so the text editor agrees with the diagram.
 * Schema errors are left to the schema plugin, which already reports every one of them.
 *
 * Limits of `validate()`: it throws on the first failure, so one hook error shows at a time,
 * and hooks run only once the schema passes.
 */
export function createSdkValidationPlugin(languageId: "json" | "yaml"): LanguageServicePlugin {
  return {
    capabilities: {
      diagnosticProvider: { interFileDependencies: false, workspaceDiagnostics: false },
    },
    create() {
      return {
        provideDiagnostics(document) {
          if (document.languageId !== languageId) return null;
          return findHookErrors(document.getText()).map(({ range, message }) =>
            toDiagnostic(document, range, message),
          );
        },
      };
    },
  };
}

type HookError = { range: Range; message: string };

/** The SDK hook error for `text`, marked where it is fixed; none while the text has syntax errors. */
function findHookErrors(text: string): HookError[] {
  // `merge`: expand `<<: *anchor` like the diagram's `js-yaml.load`, so both validate the same tasks.
  const doc = parseDocument(text, { merge: true });
  if (doc.errors.length > 0 || !isMap(doc.contents)) return [];
  try {
    validate("Workflow", doc.toJS());
    return [];
  } catch (error) {
    if (!(error instanceof DslValidationError)) return [];
    const message = hookMessage(error);
    return locate(doc, error.path, message).map((range) => ({ range, message }));
  }
}

/** The hook's own message, without the SDK's "Validation failed at …" and "'Type' is invalid - " prefixes. */
function hookMessage(error: DslValidationError): string {
  const detail = error.cause instanceof Error ? error.cause.message : error.message;
  return detail.replace(/^'[^']+' is invalid - /, "");
}

/** Where to mark an error the SDK reports at `pointer`. */
function locate(doc: Document, pointer: string, message: string): Range[] {
  const found = nodeAt(doc, pointer);
  if (!found) return [];
  if (isSeq(found.node)) {
    const repeats = repeatedTaskNames(doc, found.node.items);
    if (repeats.length > 0) return repeats;
  }
  if (pointer === "" && message.includes("DSL version")) {
    const dsl = nodeAt(doc, "/document/dsl")?.node;
    if (isScalar(dsl) && dsl.range) return [rangeOf(dsl.range)];
  }
  return found.key?.range ? [rangeOf(found.key.range)] : [];
}

/**
 * The keys of task-list entries whose name an earlier entry already has. Names compare as
 * strings
 */
function repeatedTaskNames(doc: Document, items: unknown[]): Range[] {
  const seen = new Set<string>();
  const repeats: Range[] = [];
  for (const item of items) {
    const entry = resolve(doc, item);
    const key = isMap(entry) ? entry.items[0]?.key : undefined;
    if (!isScalar(key)) continue;
    const name = String(key.value);
    const marked = isAlias(item) ? item.range : key.range;
    if (seen.has(name) && marked) repeats.push(rangeOf(marked));
    seen.add(name);
  }
  return repeats;
}

/**
 * The node at an RFC 6901 pointer, and the key it sits under (none at the root).
 * Walked by hand: list segments are indices, map segments are keys, even when they look numeric.
 */
function nodeAt(doc: Document, pointer: string): { node: Node; key?: Node } | undefined {
  let node = resolve(doc, doc.contents);
  let key: Node | undefined;
  for (const segment of pointerSegments(pointer)) {
    if (isSeq(node)) {
      key = undefined;
      node = resolve(doc, node.items[Number(segment)]);
    } else if (isMap(node)) {
      const pair = findPair(doc, node, segment);
      key = pair?.key as Node | undefined;
      node = resolve(doc, pair?.value);
    } else {
      return undefined;
    }
  }
  return node ? { node, ...(key ? { key } : {}) } : undefined;
}

/**
 * The pair for `segment` in `map`: its own key, else one a merge key
 * brings in. Own keys win, then the merged maps in order
 */
function findPair(
  doc: Document,
  map: YAMLMap,
  segment: string,
  visited = new Set<YAMLMap>(),
): Pair | undefined {
  if (visited.has(map)) return undefined;
  visited.add(map);
  const own = map.items.find(
    (pair) => isScalar(pair.key) && !isMergeKey(pair.key) && String(pair.key.value) === segment,
  );
  if (own) return own;
  for (const pair of map.items) {
    if (!isScalar(pair.key) || !isMergeKey(pair.key)) continue;
    const sources = isSeq(pair.value) ? pair.value.items : [pair.value];
    for (const source of sources) {
      const merged = resolve(doc, source);
      const found = isMap(merged) ? findPair(doc, merged, segment, visited) : undefined;
      if (found) return found;
    }
  }
  return undefined;
}

/** A `<<` key, which `yaml` parses (with `merge` on) to a symbol value. */
function isMergeKey(key: Scalar): boolean {
  return typeof key.value === "symbol" && key.value.description === "<<";
}

/** `node`, or what it names when it is an alias. */
function resolve(doc: Document, node: unknown): Node | undefined {
  if (isAlias(node)) return node.resolve(doc);
  return node == null ? undefined : (node as Node);
}

function pointerSegments(pointer: string): string[] {
  if (pointer === "") return [];
  return pointer
    .slice(1)
    .split("/")
    .map((segment) => segment.replace(/~1/g, "/").replace(/~0/g, "~"));
}

function rangeOf(range: readonly [number, number, number]): Range {
  return [range[0], range[1]];
}

function toDiagnostic(
  document: { positionAt(offset: number): Position },
  [start, end]: Range,
  message: string,
): Diagnostic {
  return {
    range: { start: document.positionAt(start), end: document.positionAt(end) },
    severity: ERROR_SEVERITY,
    message,
    source: "Open Workflow SDK",
  };
}
