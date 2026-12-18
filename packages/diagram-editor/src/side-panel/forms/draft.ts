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

import {
  collectCustomFieldsMaps,
  collectMapEntryPaths,
  customFieldsOwner,
  hasMapEntries,
  isCustomFieldsMap,
  isOwnPathMap,
} from "./mapEntries";
import { getParentPath, isAtOrBelow, joinPath } from "@/core/paths";
import {
  applyDirtyValues,
  deletePath,
  flattenTask,
  getNestedValue,
  setNestedPath,
  dropUnaskedFields,
} from "@/core/taskDraft";
import {
  ROOT_ONE_OF_PATH,
  findOwnPathField,
  oneOfValuePath,
  type FormFieldDescriptor,
} from "@/core/schemaToFormFields";
import { structuralEqual } from "@/core/structuralEqual";
import { getTaskTypeKey } from "@/core/taskTypes";
import { holdsValue, isEmptyObject, isObjectNotArray } from "@/core/utils";
import {
  deriveInnerObject,
  getValueMapInnerObject,
  nonBlankTypedText,
  serializeInnerObject,
  valueToText,
} from "./customFields/innerObjectText";
import {
  changesDiscriminator,
  constWritesByPath,
  collectFormListPaths,
  collectEventFilterLists,
  collectJsonPaths,
  collectSelectedVariants,
  collectValueMapFields,
  collectVariantFieldPaths,
  collectWholeValuePaths,
  computeSentinelDefaults,
  oneOfData,
  padRemovedPaths,
  valueMapModelValue,
} from "./taskFormContext";
import {
  SENTINEL_KEY,
  SENTINEL_PREFIX,
  SENTINEL_SUFFIX,
  innerTextPath,
  isReservedPath,
  readSentinels,
} from "./sentinels";
import { findShownField, type VariantSelector } from "./drill/drill";

// ---------------------------------------------------------------------------
// The task form's draft: the values a reset installs, and the task an Apply commits.
// ---------------------------------------------------------------------------

type Task = Record<string, unknown>;

/**
 * Builds form values from task data, adding sentinel defaults and inner object text.
 * When replacing a task (Apply/undo), pass `previousTask` to pad removed paths with "".
 * liveSentinels preserves variant selections when task data is cleared.
 */
export function buildFormValues(
  fields: FormFieldDescriptor[],
  task: Task,
  {
    previousTask,
    liveSentinels = {},
  }: { previousTask?: Task; liveSentinels?: Record<string, string> } = {},
): Record<string, unknown> {
  const sentinelDefaults = computeSentinelDefaults(fields, task, liveSentinels);
  const values: Record<string, unknown> = structuredClone({
    ...task,
    ...(Object.keys(sentinelDefaults).length > 0 ? { [SENTINEL_KEY]: sentinelDefaults } : {}),
  });
  for (const enumField of collectValueMapFields(fields)) {
    if (enumField.innerObjectFormat === undefined) continue;
    const inner = deriveInnerObject(getNestedValue(task, enumField.path));
    setNestedPath(
      values,
      innerTextPath(enumField.path),
      serializeInnerObject(inner, enumField.innerObjectFormat),
    );
  }
  if (previousTask === undefined) return values;

  padRemovedPaths(
    values,
    previousTask,
    task,
    collectWholeValuePaths(fields, task),
    collectCustomFieldsMaps(fields),
  );
  for (const enumField of collectValueMapFields(fields)) {
    if (getNestedValue(task, enumField.path) === undefined) {
      setNestedPath(values, enumField.path, "");
    }
  }
  return values;
}

/**
 * Builds the task to commit on Apply by merging dirty paths onto the original task.
 * A value-map enum whose inner text fails to parse is left as committed and named in
 * `unparsed`; Apply must not commit while `unparsed` is non-empty (no partial commits).
 * A non-array in an inline array field is saved as the text typed; its one-of is listed in
 * `asExpression`.
 * liveValue reads current form values without RHF's default fallback.
 */
export function buildTaskFromDraft({
  task,
  fields,
  values,
  dirtyFields,
  liveValue,
  added = [],
}: {
  task: Task;
  fields: FormFieldDescriptor[];
  values: Record<string, unknown>;
  dirtyFields: object;
  liveValue: (path: string) => unknown;
  /** The optional fields added in this draft (`AddedFields`). */
  added?: readonly string[];
}): { task: Task; unparsed: string[]; asExpression: string[] } {
  // JSON/YAML fields and each map entry are written whole, so deleted keys inside don't survive
  const jsonPaths = collectJsonPaths(fields);
  // The options on screen, read from the sentinels (nothing below changes them)
  const selectedVariants = collectSelectedVariants(fields, flattenTask(values, "", jsonPaths));
  const entryPaths = collectMapEntryPaths(
    fields,
    values,
    (field) => selectedVariants.get(field.path)?.variant,
  );
  const wholePaths = new Set([...jsonPaths, ...entryPaths]);
  const flatValues = flattenTask(values, "", wholePaths);
  let flatDirty = new Set<string>();
  const sentinelPaths = new Set<string>();
  for (const path of Object.keys(flattenTask(dirtyFields as Task, "", wholePaths))) {
    if (path.startsWith(SENTINEL_PREFIX)) {
      sentinelPaths.add(path.slice(SENTINEL_PREFIX.length, -SENTINEL_SUFFIX.length));
    } else if (!isReservedPath(path)) {
      flatDirty.add(path);
    }
  }

  // A non-array in an inline array field is saved as the text typed, an expression
  const asExpression: string[] = [];
  for (const { field: oneOfField, variant } of selectedVariants.values()) {
    const arrayField = findOwnPathField(oneOfField, variant, "json");
    if (arrayField?.isArray !== true) continue;
    const hasStringOption: boolean = oneOfField.variants.some(
      (other) => findOwnPathField(oneOfField, other, "string") !== undefined,
    );
    const value: unknown = flatValues[arrayField.path];
    if (!hasStringOption || value === undefined || Array.isArray(value)) continue;
    const typed: string | undefined = nonBlankTypedText(
      values,
      arrayField.path,
      value,
      arrayField.format,
    );
    if (value === "" && typed === undefined) continue;
    flatValues[arrayField.path] = typed ?? valueToText(value, arrayField.format);
    flatDirty.add(arrayField.path);
    asExpression.push(oneOfField.path);
  }

  // Convert value-map enum keys to their mapped values.
  const flatTask = flattenTask(task);
  const unparsed: string[] = [];
  for (const enumField of collectValueMapFields(fields)) {
    const live = liveValue(enumField.path);
    const raw = typeof live === "string" || live === undefined ? live : flatValues[enumField.path];
    if (typeof raw === "string") {
      const innerObj = getValueMapInnerObject(enumField, raw, values);
      if (innerObj === null) {
        // Keep the committed value, so the rest of the draft can still be measured.
        unparsed.push(enumField.path);
        flatDirty = new Set([...flatDirty].filter((path) => !isUnder(path, enumField.path)));
        continue;
      }
      flatValues[enumField.path] = valueMapModelValue(enumField, raw, innerObj);
      flatDirty.add(enumField.path);
    } else if (raw === undefined && flatTask[enumField.path] !== undefined) {
      flatValues[enumField.path] = undefined;
      flatDirty.add(enumField.path);
    }
  }

  // Handle switched one-ofs: write discriminators, remove old variant paths
  const liveSentinelPaths = new Set([...sentinelPaths].filter((p) => selectedVariants.has(p)));
  const sentinelConstWrites = new Map<string, Record<string, unknown>>();
  const sentinelStalePaths = new Map<string, string[]>();
  const sentinelPresenceKeys = new Map<string, string>();
  const presenceKeyLists = new Set<string>();
  // The committed option's own keys, where the switch changed its discriminator (call type):
  // the new option starts from none of them, as the form does (`switchVariant`).
  const replacedPaths: string[] = [];
  const markDirty = (matches: (path: string) => boolean): void => {
    for (const path of Object.keys(flatValues)) {
      if (matches(path)) flatDirty.add(path);
    }
  };
  for (const [oneOfPath, { variant }] of selectedVariants) {
    if (variant.presenceKey !== undefined) {
      sentinelPresenceKeys.set(oneOfPath, variant.presenceKey);
      if (variant.presenceKeyHoldsList) presenceKeyLists.add(oneOfPath);
    }
  }
  for (const sentinelPath of liveSentinelPaths) {
    const { field: oneOfField, variant } = selectedVariants.get(sentinelPath)!;
    if (Object.keys(variant.constWrites).length > 0) {
      sentinelConstWrites.set(sentinelPath, variant.constWrites);
    }
    const committed = oneOfField.variants.find((v) => v.matchesData(oneOfData(oneOfField, task)));
    if (committed !== undefined && changesDiscriminator(committed, variant)) {
      replacedPaths.push(...committed.fields.map((field) => field.path));
      // The new option is written whole from the draft: a value typed back to what the old
      // option held (gRPC `method: get` after HTTP's `get`) is clean to RHF, yet must survive.
      const ownPaths = variant.fields.map((field) => field.path);
      markDirty((path) => ownPaths.some((own) => isAtOrBelow(path, own)));
    } else if (committed !== undefined && committed !== variant) {
      // Switched from a primitive (a reference: `retry: default`) to an option with fields below
      // the one-of: RHF's dirty state there can't be trusted. A full re-sync compares the object
      // with the primitive default and marks the whole path `true`; the next field edit replaces
      // that with an object holding only its own leaf, so earlier edits would not be written.
      const valuePath = oneOfValuePath(oneOfField.path);
      if (valuePath !== "" && !isObjectNotArray(getNestedValue(task, valuePath))) {
        markDirty((path) => path !== valuePath && isAtOrBelow(path, valuePath));
      }
    }
    const selectedPaths = new Set(collectVariantFieldPaths(variant.fields));
    const stalePaths = oneOfField.variants
      .filter((v) => v !== variant)
      .flatMap((v) => collectVariantFieldPaths(v.fields))
      .filter((p) => !selectedPaths.has(p));
    if (stalePaths.length > 0) {
      sentinelStalePaths.set(sentinelPath, stalePaths);
    }
  }

  // A plain copy: the task may hold SDK class instances.
  const base: Task = replacedPaths.length > 0 ? structuredClone(task) : task;
  for (const path of replacedPaths) deletePath(base, path.split("."), { prune: false });

  const built = applyDirtyValues(base, flatValues, flatDirty, {
    sentinelPaths: liveSentinelPaths,
    sentinelConstWrites,
    sentinelStalePaths,
    formListPaths: collectFormListPaths(fields),
    eventFilterLists: collectEventFilterLists(fields),
    sentinelPresenceKeys,
    presenceKeyLists,
    nullablePaths: entryPaths,
  });
  keepSwitchedEmptyMaps(built, values, selectedVariants, liveSentinelPaths);
  keepRequiredContainers(built, task, selectedVariants, liveSentinelPaths);
  settleAddedFields(built, task, fields, selectedVariants, added);
  dropUnaskedFields(fields, built);
  return { task: built, unparsed, asExpression };
}

/**
 * A required one-of switched to a map option with no entries yet (`set`: string → key-value) is
 * committed as `{}`, so validation reports the empty map instead of the task losing its key.
 */
function keepSwitchedEmptyMaps(
  built: Task,
  values: Record<string, unknown>,
  selectedVariants: ReturnType<typeof collectSelectedVariants>,
  switched: ReadonlySet<string>,
): void {
  for (const path of switched) {
    const selected = selectedVariants.get(path);
    if (selected === undefined || !selected.field.required) continue;
    if (!isOwnPathMap(selected.field, selected.variant)) continue;
    if (getNestedValue(values, path) === undefined || getNestedValue(built, path) !== undefined) {
      continue;
    }
    setNestedPath(built, path, {});
  }
}

/**
 * Keeps emptied required containers as `{}` (e.g. call's `with`) so validation reports
 * missing fields inside them, not the container itself. Only for containers the task had
 * or gained by switching options—prevents false "modified" state on open.
 */
function keepRequiredContainers(
  built: Task,
  task: Task,
  selectedVariants: ReturnType<typeof collectSelectedVariants>,
  switched: ReadonlySet<string>,
): void {
  const root = selectedVariants.get(ROOT_ONE_OF_PATH);
  if (root === undefined) return;
  const requiredContainers = root.variant.fields.filter(
    (field) =>
      field.required &&
      (field.kind === "object" || (field.kind === "one-of" && field.keyCombinations === true)),
  );
  for (const { path } of requiredContainers) {
    const keep = switched.has(ROOT_ONE_OF_PATH) || getNestedValue(task, path) !== undefined;
    if (keep && getNestedValue(built, path) === undefined) setNestedPath(built, path, {});
  }
}

/**
 * Whether `field`'s value in `values` holds anything, read through its descriptors. A whole value
 * (JSON, a map) is the user's data, so any content counts (`{ note: "" }`, `{ items: [] }`), also
 * nested in an object or option (`output.as`); only form-shaped values can be padding.
 */
export function fieldHoldsValue(
  field: FormFieldDescriptor,
  values: Record<string, unknown>,
): boolean {
  if (isCustomFieldsMap(field)) return hasMapEntries(field, values);
  switch (field.kind) {
    case "object":
    case "section":
      return field.children.some((child) => fieldHoldsValue(child, values));
    // Any option's reading: a `{ note: "" }` is padding to a string option, content to a JSON one.
    case "one-of":
      return field.variants.some((v) => v.fields.some((child) => fieldHoldsValue(child, values)));
    case "json":
    case "map":
    case "keyed-objects": {
      const value = getNestedValue(values, field.path);
      return (
        value !== undefined &&
        value !== "" &&
        !(Array.isArray(value) && value.length === 0) &&
        !isEmptyObject(value)
      );
    }
    default: {
      const value = getNestedValue(values, field.path);
      // A value-map enum's chosen key is its value: `{ exponential: {} }` holds one
      if (field.kind === "enum" && field.valueMap !== undefined && isObjectNotArray(value)) {
        return Object.keys(value).length > 0;
      }
      return holdsValue(value);
    }
  }
}

/**
 * Fields added in this draft and left empty are dropped on Apply.
 */
function settleAddedFields(
  built: Task,
  task: Task,
  fields: FormFieldDescriptor[],
  selectedVariants: ReturnType<typeof collectSelectedVariants>,
  added: readonly string[],
): void {
  const chosen: VariantSelector = (field) => selectedVariants.get(field.path)?.variant;
  // Parents first: a parent dropped takes its added children with it, a required child comes back.
  for (const path of [...added].sort()) {
    if (getNestedValue(task, path) !== undefined) continue;
    const value = getNestedValue(built, path);
    const field = findShownField(fields, path, chosen);
    if (field === undefined ? holdsValue(value) : fieldHoldsValue(field, built)) continue;
    const shownFields =
      field?.kind === "object"
        ? field.children
        : field?.kind === "one-of"
          ? chosen(field)?.fields
          : undefined;
    if (shownFields?.some((shown) => shown.required)) {
      if (value === undefined) setNestedPath(built, path, {});
    } else if (value !== undefined) {
      deletePath(built, path.split("."), { prune: false });
    }
  }
}

// ---------------------------------------------------------------------------
// Draft changes — the one answer to "is there unsaved work?" and "what changed?"
// ---------------------------------------------------------------------------

export type DraftChanges = {
  /** True when Apply would change the task. */
  hasChanges: boolean;
  /**
   * What changed, one entry per change: each switched one-of's path, and each other path whose
   * value differs. Never empty while `hasChanges`
   */
  paths: string[];
  /**
   * Set when Apply would commit the task without its task-type key (an emptied Call Function
   * name): the graph cannot be built from such a task, so Apply refuses it, even anyway.
   */
  losesTaskType?: true;
};

export const NO_DRAFT_CHANGES: DraftChanges = { hasChanges: false, paths: [] };

/** True when `path` equals or is nested under `ancestor */
const isUnder = (path: string, ancestor: string) =>
  ancestor === ROOT_ONE_OF_PATH || isAtOrBelow(path, ancestor);

/**
 * True when a flattened `value` at `path` is an object `flattenTask` kept as a leaf only because
 * it holds nothing but empty containers (`{ shell: {} }`), rather than a map or JSON value.
 */
const isEmptyContainer = (value: unknown, path: string, wholeValuePaths: ReadonlySet<string>) =>
  isObjectNotArray(value) && !wholeValuePaths.has(path);

/** A switched option's presence key path, while Apply writes it empty (`[]` or `{}`). */
function emptyPresenceKeyPath(
  oneOfPath: string,
  presenceKey: string | undefined,
  built: Task,
): string[] {
  if (presenceKey === undefined) return [];
  const path = joinPath(oneOfValuePath(oneOfPath), presenceKey);
  const value = getNestedValue(built, path);
  const empty = Array.isArray(value) ? value.length === 0 : isEmptyObject(value);
  return empty ? [path] : [];
}

/**
 * Compares the built task with the original to detect real changes.
 * More accurate than RHF's `isDirty` which doesn't reset and flags stale paths.
 * Variant switches count once, with any value at their own path; only user-edited fields under
 * them count separately. A JSON value or a map counts once, however many of its entries change.
 */
export function computeDraftChanges({
  task,
  fields,
  values,
  dirtyFields,
  defaultValues,
  liveValue,
  added = [],
}: {
  task: Task;
  fields: FormFieldDescriptor[];
  values: Record<string, unknown>;
  dirtyFields: object;
  defaultValues: Record<string, unknown> | undefined;
  liveValue: (path: string) => unknown;
  /** The optional fields added in this draft: Apply commits some of them although empty. */
  added?: readonly string[];
}): DraftChanges {
  const {
    task: built,
    unparsed,
    asExpression,
  } = buildTaskFromDraft({
    task,
    fields,
    values,
    dirtyFields,
    liveValue,
    added,
  });
  // Unparsed inner text counts as unsaved work, beside whatever else changed. So does an inline
  // array saved as an expression: the text may equal the committed one, yet Apply resets the option.
  if (unparsed.length === 0 && asExpression.length === 0 && structuralEqual(built, task)) {
    return NO_DRAFT_CHANGES;
  }

  const jsonPaths = collectJsonPaths(fields);
  const committedLabels = readSentinels(defaultValues ?? {});
  const shown = collectSelectedVariants(fields, flattenTask(values, "", jsonPaths));
  const switchedVariants = [...shown].filter(([path, { variant }]) => {
    const committed = committedLabels[path];
    return committed !== undefined && committed !== variant.label;
  });
  const switched = switchedVariants.map(([path]) => path);
  // The constants a switched option writes (`call: http`), and its key written empty to keep the
  // choice (`any: []`), are the switch, not an edit of their own.
  const switchConstants = new Set(
    switchedVariants.flatMap(([, { field, variant }]) => [
      ...constWritesByPath(field, variant).keys(),
      ...emptyPresenceKeyPath(field.path, variant.presenceKey, built),
    ]),
  );

  const dirty = Object.keys(flattenTask(dirtyFields as Task, "", jsonPaths)).filter(
    (path) => !isReservedPath(path),
  );
  // JSON values and maps are one field to the user: each counts once, whatever changed inside.
  // Read from each side's own variants: a path can be a map in one variant only (call's `with`).
  const wholeBefore = collectWholeValuePaths(fields, task);
  // The draft is read through the options the form shows
  const wholeAfter = collectWholeValuePaths(fields, built, shown);
  // Check if path was user-edited (not just switch padding). A whole value's own entries count.
  const edited = (path: string) =>
    dirty.some((d) => isUnder(path, d) || (wholeAfter.has(path) && d.startsWith(`${path}.`)));
  // A removed field is one change, not one per value it held.
  // A value the switch discarded (an edit in the old variant) is part of the switch, as in `differing`
  const removed = collectRemovedPaths(dirty, values, task, built).filter(
    (path) =>
      ![...wholeBefore].some((whole) => path.startsWith(`${whole}.`)) &&
      !switched.some((oneOf) => isUnder(path, oneOf)),
  );
  const before = flattenTask(task, "", wholeBefore);
  const after = flattenTask(built, "", wholeAfter);
  const allPaths = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  const differing = allPaths.filter(
    (path) =>
      !structuralEqual(before[path], after[path]) &&
      !removed.some((removedPath) => isAtOrBelow(path, removedPath)) &&
      // An emptied container is part of the change below it (clearing a variant's only field)
      !(
        (isEmptyContainer(before[path], path, wholeBefore) ||
          isEmptyContainer(after[path], path, wholeAfter)) &&
        allPaths.some((other) => other.startsWith(`${path}.`))
      ) &&
      // A value at a switched one-of's own path is part of the switch
      !switched.includes(path) &&
      !switchConstants.has(path) &&
      // Exclude paths that differ only as switch containers
      !switched.some((oneOf) => oneOf.startsWith(`${path}.`)) &&
      (!switched.some((oneOf) => isUnder(path, oneOf)) || (path in after && edited(path))),
  );

  // A "Custom fields" map is one field like any map: its entries are leaves of its object, so
  // each entry's path counts as the map's.
  const customFieldsMaps = collectCustomFieldsMaps(fields);
  const paths = [
    ...new Set(
      [...switched, ...removed, ...differing, ...unparsed].map(
        (path) => customFieldsOwner(customFieldsMaps, path)?.path ?? path,
      ),
    ),
  ];
  return {
    hasChanges: true,
    paths: paths.length > 0 ? paths : [""],
    ...(getTaskTypeKey(built) === undefined ? { losesTaskType: true as const } : {}),
  };
}

/**
 * The fields the draft removed (✕): for each dirty path, its outermost ancestor that is
 * `undefined` in the draft, was set in the task, and is gone from the built task.
 */
function collectRemovedPaths(
  dirty: readonly string[],
  values: Record<string, unknown>,
  task: Task,
  built: Task,
): string[] {
  const removed = new Set<string>();
  for (const path of dirty) {
    let outermost: string | undefined;
    for (let current = path; current !== ""; current = getParentPath(current)) {
      if (
        getNestedValue(values, current) === undefined &&
        getNestedValue(task, current) !== undefined &&
        getNestedValue(built, current) === undefined
      ) {
        outermost = current;
      }
    }
    if (outermost !== undefined) removed.add(outermost);
  }
  return [...removed];
}
