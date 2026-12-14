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

import { getParentPath, isIndexSegment, joinPath } from "./paths";
import {
  ROOT_ONE_OF_PATH,
  forEachField,
  oneOfValuePath,
  type FormFieldDescriptor,
} from "./schemaToFormFields";
import { getTaskTypeKey } from "./taskTypes";
import { isEmptyObject, isObjectNotArray, isSafeKey } from "./utils";

/**
 * Flattens a task object into a dot-notation record (`with.endpoint.uri`), the shape the panel's
 * draft is keyed by. `unflattenValues` is the inverse. Arrays are kept whole at their own path:
 * they are edited as one value.
 */

export function flattenTask(
  value: unknown,
  prefix = "",
  wholeValuePaths: ReadonlySet<string> = new Set(),
): Record<string, unknown> {
  if (value === null || value === undefined) return {};
  if (Array.isArray(value)) {
    return prefix ? { [prefix]: value } : {};
  }
  if (typeof value === "object") {
    const obj = value as Record<string, unknown>;
    const result: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      const fullKey = joinPath(prefix, k);
      if (Array.isArray(v) || wholeValuePaths.has(fullKey)) {
        result[fullKey] = v;
      } else if (typeof v === "object" && v !== null) {
        const nested = flattenTask(v, fullKey, wholeValuePaths);
        // If recursing into the object produced no entries but the object itself
        // is non-empty, keep it as a leaf so it is not silently discarded.
        // Truly empty objects ({}) are dropped as before.
        if (Object.keys(nested).length === 0 && Object.keys(v as object).length > 0) {
          result[fullKey] = v;
        } else {
          Object.assign(result, nested);
        }
      } else {
        result[fullKey] = v;
      }
    }
    return result;
  }
  return prefix ? { [prefix]: value } : {};
}

/** Where a `requiredWhen` field's condition is read: its sibling `key`. */
export function requiredWhenPath(field: FormFieldDescriptor): string | undefined {
  return field.requiredWhen && joinPath(getParentPath(field.path), field.requiredWhen.key);
}

/** Whether `data` asks for `field`: true unless its `requiredWhen` sibling holds another value. */
export function isFieldAsked(field: FormFieldDescriptor, data: Record<string, unknown>): boolean {
  const conditionPath = requiredWhenPath(field);
  return (
    conditionPath === undefined || getNestedValue(data, conditionPath) === field.requiredWhen!.value
  );
}

/**
 * Deletes from `data` every field it does not ask for (`requiredWhen`): the form hides them, so
 * neither Apply nor validation may see them.
 */
export function dropUnaskedFields(
  fields: readonly FormFieldDescriptor[],
  data: Record<string, unknown>,
): void {
  forEachField(fields, (field) => {
    if (!isFieldAsked(field, data)) deletePath(data, field.path.split("."), { prune: false });
  });
}

/**
 * Walks an arbitrary nested object along a dot-notation path.
 * Returns `undefined` if any segment is missing.
 */
export function getNestedValue(data: Record<string, unknown>, path: string): unknown {
  const parts = path.split(".");
  let current: unknown = data;
  for (const part of parts) {
    if (current === null || current === undefined) return undefined;
    if (typeof current !== "object") return undefined;
    // A numeric segment indexes a list (an event-filter-list entry: `to.all.1.with`).
    if (Array.isArray(current) && !isListIndexInto(current, part)) return undefined;
    if (!Object.prototype.hasOwnProperty.call(current, part)) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

export function setNestedPath(obj: Record<string, unknown>, dotPath: string, value: unknown): void {
  const parts = dotPath.split(".");
  if (parts.some((part) => !isSafeKey(part))) {
    return;
  }
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i]!;
    const next = Object.prototype.hasOwnProperty.call(current, part) ? current[part] : undefined;
    // Copy on write: a list entry path (`all.1.with`) copies the list, never replaces it.
    current[part] = isListIndexInto(next, parts[i + 1]!)
      ? [...next]
      : next && typeof next === "object" && !Array.isArray(next)
        ? { ...(next as Record<string, unknown>) }
        : {};
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]!] = value;
}

/** Whether `segment` indexes into `value` as a list entry (`all.1` on an array). */
export function isListIndexInto(value: unknown, segment: string): value is unknown[] {
  return Array.isArray(value) && isIndexSegment(segment);
}

/**
 * Reconstructs a nested task object from the flat dot-notation form values
 * produced by `flattenTask` above. Arrays (child-task-list values) are
 * kept as-is.
 * Empty strings and undefined values are omitted so the resulting object only carries
 * properties that were actually set. `null` is kept (a map entry can hold it): callers drop
 * the nulls that mean a cleared field.
 */
export function unflattenValues(flat: Record<string, unknown>): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [dotPath, value] of Object.entries(flat)) {
    if (value === undefined || value === "") continue;
    const parts = dotPath.split(".");
    if (parts.some((part) => !isSafeKey(part))) continue;
    let current = result;
    for (let i = 0; i < parts.length - 1; i++) {
      const part = parts[i]!;
      // Anything but an object (a kept `null` included) can't hold the deeper path: replace it
      const next = current[part];
      current = isObjectNotArray(next) ? next : (current[part] = {});
    }
    current[parts[parts.length - 1]!] = value;
  }
  return result;
}

/* Removes empty values (null, undefined, "") from objects and arrays.
 * Used to clean up ordered maps where clearing a field means deleting it.
 */
export function pruneEmptyLeaves<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((entry) => pruneEmptyLeaves(entry)) as T;
  }

  if (value === null || typeof value !== "object") {
    return value;
  }

  const result: Record<string, unknown> = Object.create(null) as Record<string, unknown>;
  for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
    if (v === undefined || v === null || v === "") {
      continue;
    }
    result[key] = pruneEmptyLeaves(v);
  }
  return result as T;
}

/**
 * Prune empty `containers` from draft list entries. Remove any `containers` path that became
 * `{}` in the draft (was non-empty in committed version). Process deepest-first to cascade
 * removal up to emptied parents. Note: Only `containers` are pruned - other `{}` values may be unintentional
 */
export function pruneEmptiedObjects(
  list: unknown[],
  committed: unknown,
  containers: readonly string[],
): unknown[] {
  const before = Array.isArray(committed) ? committed : [];
  const deepestFirst = [...containers].sort((x, y) => y.split(".").length - x.split(".").length);
  return list.map((entry, index) => {
    if (!isObjectNotArray(entry)) return entry;
    const committedEntry = isObjectNotArray(before[index]) ? before[index] : {};
    let result: Record<string, unknown> = entry;
    for (const path of deepestFirst) {
      if (!isEmptyObject(getNestedValue(result, path))) continue;
      if (isEmptyObject(getNestedValue(committedEntry, path))) continue;
      result = deepClone(result);
      deletePath(result, path.split("."), { prune: false });
    }
    return result;
  });
}

export type ApplyDirtyOptions = {
  /** Paths dirty solely because the variant selector (sentinel) changed. */
  sentinelPaths?: Set<string>;
  /**
   * For each sentinel-dirty path, the constWrites of the selected variant
   * (hidden discriminator properties that must be written into the model).
   */
  sentinelConstWrites?: Map<string, Record<string, unknown>>;
  /**
   * For each sentinel-dirty path, the model paths that belong exclusively to
   * the previously active variant(s) and must be removed from the result.
   */
  sentinelStalePaths?: Map<string, string[]>;
  /**
   * Paths holding a list the user edits through an `ordered-map`. Only these get their
   * empty leaves pruned, because clearing a control is how you remove a key there.
   */
  formListPaths?: Set<string>;
  /**
   * Prune emptied `with` and `correlate` containers from event-filter entries.
   * Exception: preserve switch case names even when their content is empty
   */
  eventFilterLists?: ReadonlyMap<string, readonly string[]>;
  /** Presence key of each selected variant on screen (e.g. run -> container). */
  sentinelPresenceKeys?: Map<string, string>;
  /** One-of paths whose presence key holds a list (listen's `any`): written as `[]`, not `{}`. */
  presenceKeyLists?: ReadonlySet<string>;
  /**
   * Paths whose value is user data (map entries): `null` there is written as a value, not read
   * as a cleared field.
   */
  nullablePaths?: ReadonlySet<string>;
};

/**
 * Produces an updated task by applying only the dirty form fields onto a deep
 * clone of the original task.
 *
 * @param original   - The current task snapshot held in the store, used as
 *                     the base for the deep clone.
 * @param allValues  - All flat dot-notation form values from `form.getValues()`.
 * @param dirtyPaths - Set of dot-notation paths that are dirty according to
 *                     react-hook-form's `dirtyFields` (top-level keys only is
 *                     sufficient because `KeyValueMapField` registers individual
 *                     leaf paths under the map prefix).
 * @param options    - What the variant switches on screen add to the merge; see
 *                     {@link ApplyDirtyOptions}.
 */
export function applyDirtyValues(
  original: Record<string, unknown>,
  allValues: Record<string, unknown>,
  dirtyPaths: Set<string>,
  {
    sentinelPaths = new Set(),
    sentinelConstWrites = new Map(),
    sentinelStalePaths = new Map(),
    formListPaths = new Set(),
    eventFilterLists = new Map(),
    sentinelPresenceKeys = new Map(),
    presenceKeyLists = new Set(),
    nullablePaths = new Set(),
  }: ApplyDirtyOptions = {},
): Record<string, unknown> {
  const emptyPresenceValue = (oneOfPath: string) => (presenceKeyLists.has(oneOfPath) ? [] : {});
  // Deep clone the original so we never mutate the store value.
  const result = deepClone(original);
  const taskTypeKey = getTaskTypeKey(original);

  for (const [dotPath, value] of Object.entries(allValues)) {
    if (!isDirtyPath(dotPath, dirtyPaths)) continue;

    // A dirty path with an empty / null value means the user cleared the
    // field — delete it from the clone rather than writing an empty string.
    if (value === undefined || value === "" || (value === null && !nullablePaths.has(dotPath))) {
      deletePath(result, dotPath.split("."), {
        prune: !sentinelPaths.has(dotPath),
        protectedKey: taskTypeKey,
      });
    } else if (Array.isArray(value) && formListPaths.has(dotPath)) {
      const pruned = pruneEmptyLeaves(value);
      const containers = eventFilterLists.get(dotPath);
      setPath(
        result,
        dotPath.split("."),
        containers === undefined
          ? pruned
          : pruneEmptiedObjects(pruned, getNestedValue(original, dotPath), containers),
      );
    } else {
      setPath(result, dotPath.split("."), value);
    }
  }

  // For sentinel paths: write const discriminators, delete stale variant paths,
  // and delete the model path itself unless a dirty field supplied a value.
  for (const sentinelPath of sentinelPaths) {
    // A one-of inside a field the user removed keeps nothing: no discriminator, no presence key.
    if (isRemovedPath(sentinelPath, allValues, dirtyPaths)) continue;
    const prefix = sentinelPath + ".";
    const baseParts = oneOfPathParts(sentinelPath);

    const constWrites = sentinelConstWrites.get(sentinelPath);
    if (constWrites && Object.keys(constWrites).length > 0) {
      for (const [constKey, constVal] of Object.entries(constWrites)) {
        setPath(result, [...baseParts, constKey], constVal);
      }
    }

    // Remove fields that belong exclusively to the old variant(s) so they do
    // not bleed into the newly selected variant's representation.
    // Exclude any path that is also a constWrite key for this sentinel — those
    // were just set above and must not be clobbered (e.g. the `call` field is a
    // plain string in some variants but a const discriminator in others).
    const constWriteAbsolutePaths = constWrites
      ? new Set(Object.keys(constWrites).map((k) => [...baseParts, k].join(".")))
      : undefined;
    const stalePaths = sentinelStalePaths.get(sentinelPath);
    if (stalePaths) {
      for (const stalePath of stalePaths) {
        // Only delete when the user has not explicitly set the path in this edit
        // and the path is not occupied by a constWrite for this sentinel.
        if (!isDirtyPath(stalePath, dirtyPaths) && !constWriteAbsolutePaths?.has(stalePath)) {
          deletePath(result, stalePath.split("."), { prune: true, protectedKey: taskTypeKey });
        }
      }
    }

    const suppliedByEdit = [...dirtyPaths].some(
      (p) => p === sentinelPath || p.startsWith(prefix) || sentinelPath.startsWith(p + "."),
    );
    // Presence-keyed variants sit beside siblings; write the key empty to preserve selection
    const presenceKey = sentinelPresenceKeys.get(sentinelPath);
    if (presenceKey !== undefined) {
      const keyParts = [...baseParts, presenceKey];
      if (getPath(result, keyParts) === undefined) {
        setPath(result, keyParts, emptyPresenceValue(sentinelPath));
      }
    } else if (!suppliedByEdit) {
      deletePath(result, sentinelPath.split("."), { prune: false });
    } else if (
      sentinelPath !== ROOT_ONE_OF_PATH &&
      !wroteOwnValue(sentinelPath, allValues, dirtyPaths) &&
      [...dirtyPaths].some((p) => p.startsWith(prefix)) &&
      !isObjectNotArray(getPath(result, baseParts))
    ) {
      // New option is empty - commit the empty container. Direct user values override stale fields
      setPath(result, baseParts, {});
    }
  }

  // Restore a selected variant's key that an edit emptied, so the selection survives
  for (const [oneOfPath, presenceKey] of sentinelPresenceKeys) {
    if (sentinelPaths.has(oneOfPath) || isRemovedPath(oneOfPath, allValues, dirtyPaths)) continue;
    const keyParts = [...oneOfPathParts(oneOfPath), presenceKey];
    if (getPath(original, keyParts) !== undefined && getPath(result, keyParts) === undefined) {
      setPath(result, keyParts, emptyPresenceValue(oneOfPath));
    }
  }

  return result;
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

/** Where a one-of's values sit, as segments: none for the root one-of. */
function oneOfPathParts(oneOfPath: string): string[] {
  const path = oneOfValuePath(oneOfPath);
  return path === "" ? [] : path.split(".");
}

function deepClone<T>(value: T): T {
  // JSON round-trip is sufficient: task data is always plain JSON-serialisable.
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Returns true when `dotPath` should be written.
 *
 * react-hook-form's `dirtyFields` uses top-level keys for simple scalar
 * fields and individual leaf paths for `KeyValueMapField` entries (which
 * register their keys as `mapPath.entryKey`). A path is considered dirty
 * when it either matches a key in `dirtyPaths` exactly, or when it starts
 * with a dirty prefix (map-field case).
 */
function isDirtyPath(dotPath: string, dirtyPaths: Set<string>): boolean {
  if (dirtyPaths.has(dotPath)) return true;
  for (const dirty of dirtyPaths) {
    // Case 1: dotPath is a leaf under a dirty parent
    if (dotPath.startsWith(dirty + ".")) return true;
    // Case 2: a dirty leaf is nested under dotPath
    if (dirty.startsWith(dotPath + ".")) return true;
  }
  return false;
}

// True when `path` or an ancestor was removed: dirty, and `undefined` in the form values.
function isRemovedPath(
  path: string,
  allValues: Record<string, unknown>,
  dirtyPaths: Set<string>,
): boolean {
  if (path === ROOT_ONE_OF_PATH) return false;
  for (let current = path; current !== ""; current = getParentPath(current)) {
    if (
      Object.prototype.hasOwnProperty.call(allValues, current) &&
      allValues[current] === undefined &&
      dirtyPaths.has(current)
    ) {
      return true;
    }
  }
  return false;
}

// True when the edit wrote a value (not clearing a field) at `path` itself (not nested children).
function wroteOwnValue(
  path: string,
  allValues: Record<string, unknown>,
  dirtyPaths: Set<string>,
): boolean {
  const value = allValues[path];
  return dirtyPaths.has(path) && value !== undefined && value !== null && value !== "";
}

// The value at a path within `obj`, or `undefined` when any step is not an object.
function getPath(obj: Record<string, unknown>, parts: string[]): unknown {
  let node: unknown = obj;
  for (const part of parts) {
    if (!isObjectNotArray(node)) return undefined;
    node = node[part];
  }
  return node;
}

/** Sets a value at a dot-notation path within `obj`, creating intermediates as needed. */
function setPath(obj: Record<string, unknown>, parts: string[], value: unknown): void {
  if (parts.some((p) => !isSafeKey(p))) {
    throw new Error(`Unsafe path segment in: ${parts.join(".")}`);
  }
  let current = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const part = parts[i]!;
    // Anything but an object (a map entry's `null` included) can't hold the deeper path
    if (!Object.prototype.hasOwnProperty.call(current, part) || !isObjectNotArray(current[part])) {
      current[part] = Object.create(null) as Record<string, unknown>;
    }
    current = current[part] as Record<string, unknown>;
  }
  current[parts[parts.length - 1]!] = value;
}

/** Removes a key at a dot-notation path within `obj`. Cleans up empty parent objects.
 * @param options.prune        - Whether parents emptied by the deletion are removed too.
 * @param options.protectedKey - A top-level key that is never pruned
 */
export function deletePath(
  obj: Record<string, unknown>,
  parts: string[],
  options: { prune: boolean; protectedKey?: string | undefined } = { prune: true },
): void {
  if (parts.length === 0) return;
  if (parts.some((p) => !isSafeKey(p))) {
    throw new Error(`Unsafe path segment in: ${parts.join(".")}`);
  }
  if (parts.length === 1) {
    delete obj[parts[0]!];
    return;
  }
  const head = parts[0]!;
  const child = obj[head];
  if (child !== null && typeof child === "object" && !Array.isArray(child)) {
    deletePath(child as Record<string, unknown>, parts.slice(1), { prune: options.prune });
    // Remove the parent if it became empty after deletion.
    if (options.prune && head !== options.protectedKey && Object.keys(child).length === 0) {
      delete obj[head];
    }
  }
}
