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

import { isMap, isScalar, isSeq, parseDocument, type Node } from "yaml";

/**
 * The key whose object value holds the cursor. `empty`: the value is not an object yet: still
 * blank (`with:`), or the object's first key being typed, which YAML reads as the key's text
 * (`with:\n  me`). `typedEnd`: where that typed word ends.
 */
export type OwnerKey = { keyStart: number; keyEnd: number; empty: boolean; typedEnd?: number };

/**
 * Finds the key whose object value contains the cursor position.
 */
export function ownerKeyAt(text: string, offset: number): OwnerKey | undefined {
  const doc = parseDocument(text);
  const column = (at: number) => at - (text.lastIndexOf("\n", at - 1) + 1);
  let owner: OwnerKey | undefined;

  const visit = (node: unknown, end: number): void => {
    if (isSeq(node)) {
      node.items.forEach((item, index) => {
        visit(item, startOf(node.items[index + 1]) ?? end);
      });
      return;
    }
    if (!isMap(node)) return;
    node.items.forEach((pair, index) => {
      const key = pair.key as Node | null;
      if (!isScalar(key) || !key.range) return;
      const next = startOf(node.items[index + 1]?.key) ?? end;
      const value = pair.value as Node | null;
      const typedEnd = typedWordEnd(value, key.range[1]);
      if (holdsOffset(key.range, value, next, node.flow === true, typedEnd !== undefined)) {
        owner = {
          keyStart: key.range[0],
          keyEnd: key.range[1],
          empty: !isMap(value),
          ...(typedEnd === undefined ? {} : { typedEnd }),
        };
      }
      visit(value, next);
    });
  };

  /**
   * Where a plain word on a line below its key ends (`with:\n  me`): the object's first key being
   * typed, while the cursor is still in or at the end of it. Text on the key's own line
   * (`call: http`) is a value, and so is a `null` or `~` on either line.
   */
  const typedWordEnd = (value: Node | null, keyEnd: number): number | undefined => {
    if (!isScalar(value) || value.type !== "PLAIN" || value.value === null || !value.range) {
      return undefined;
    }
    const [start, end] = value.range;
    if (offset > end || !text.slice(keyEnd, start).includes("\n")) return undefined;
    return end;
  };

  /** Whether the value of the key at `keyRange` is an object (or not one yet) holding `offset`. */
  const holdsOffset = (
    keyRange: readonly number[],
    value: Node | null,
    next: number,
    inFlow: boolean,
    typed: boolean,
  ): boolean => {
    if (isMap(value) && value.flow) {
      const range = value.range;
      return range != null && offset > range[0] && offset < range[1];
    }
    // Inside `{…}` only a `{…}` value holds anything; `"call": "http"` holds nothing.
    if (inFlow) return false;
    if (!isMap(value) && !isBlank(value) && !typed) return false;
    return offset > keyRange[1]! && offset <= next && column(offset) > column(keyRange[0]!);
  };

  visit(doc.contents, text.length);
  return owner;
}

/**
 * Whether a key has no value written (`with:`). An explicit `null` or `~` is a value, as YAML
 * reads it: the lines below belong to the key's parent, so the parent owns the cursor.
 */
function isBlank(value: Node | null): boolean {
  if (value === null) return true;
  if (!isScalar(value) || value.value !== null) return false;
  return !value.range || value.range[0] === value.range[1];
}

function startOf(node: unknown): number | undefined {
  return (node as Node | null | undefined)?.range?.[0];
}
