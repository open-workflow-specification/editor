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

import type { ErrorObject } from "ajv/dist/2020";
import { getMissingProperty } from "@/core/ajvErrorUtils";
import { getParentPath, isAtOrBelow, joinPath, pointerToDotPath } from "@/core/paths";
import {
  ROOT_ONE_OF_PATH,
  RUNTIME_EXPRESSION_PATTERN,
  forEachField,
  oneOfValuePath,
  type FormFieldDescriptor,
} from "@/core/schemaToFormFields";
import { isObjectNotArray } from "@/core/utils";
import {
  flattenTask,
  getNestedValue,
  pruneEmptyLeaves,
  dropUnaskedFields,
  setNestedPath,
  unflattenValues,
} from "@/core/taskDraft";
import { isReservedPath } from "../sentinels";
import { collectMapEntryPaths, isOwnPathMap } from "../mapEntries";
import {
  collectFormListPaths,
  collectLeafKinds,
  collectValueMapFields,
  constWritesByPath,
  selectedVariantIndexFromSentinels,
  valueMapModelValue,
} from "../taskFormContext";
import { getValueMapInnerObject } from "../customFields/innerObjectText";
import { buildActiveFormView } from "./activeFormView";

// ---------------------------------------------------------------------------
// Form value sanitization for Ajv schema validation
// ---------------------------------------------------------------------------

/**
 * Strips internal form sentinels, injects active variant constWrites,
 * and prunes empty strings so the object passed to Ajv matches the intended model state.
 */
export function prepareValuesForValidation(
  formValues: Record<string, unknown>,
  fields: FormFieldDescriptor[] = [],
  sentinels: Record<string, unknown> = {},
): Record<string, unknown> {
  // A map entry is one value, as Apply writes it, and `null` there is a value
  const entryPaths = collectMapEntryPaths(
    fields,
    formValues,
    (field) => field.variants[selectedVariantIndexFromSentinels(field, sentinels, formValues)],
  );
  const flat = flattenTask(formValues, "", entryPaths);

  // Remove internal sentinel keys
  const cleanedFlat: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(flat)) {
    if (isReservedPath(key)) {
      continue;
    }
    // Prune empty strings, null, undefined
    if (val !== "" && val !== undefined && (val !== null || entryPaths.has(key))) {
      cleanedFlat[key] = val;
    }
  }

  // Apply prunes the empty leaves of the lists edited through form controls.
  for (const listPath of collectFormListPaths(fields)) {
    const list = cleanedFlat[listPath];
    if (Array.isArray(list)) cleanedFlat[listPath] = pruneEmptyLeaves(list);
  }

  // valueMap-backed enums hold a string key in the form; Apply rebuilds the model shape
  // ({ [key]: payload }), so validate that same shape instead of the bare key.
  for (const field of collectValueMapFields(fields)) {
    const live = getNestedValue(formValues, field.path);
    if (typeof live !== "string") {
      continue; // untouched (already an object) or absent: flattened values are accurate
    }
    for (const key of Object.keys(cleanedFlat)) {
      if (isAtOrBelow(key, field.path)) {
        delete cleanedFlat[key];
      }
    }
    // An unparseable payload is reported inline by EnumControl; validate it as empty here.
    const modelValue = valueMapModelValue(
      field,
      live,
      getValueMapInnerObject(field, live, formValues) ?? {},
    );
    if (modelValue !== undefined) {
      cleanedFlat[field.path] = modelValue;
    }
  }

  // Inject constWrites from active oneOf variants
  for (const field of fields) {
    if (field.kind === "one-of") {
      const activeIdx = selectedVariantIndexFromSentinels(field, sentinels, formValues);
      const activeVariant = field.variants[activeIdx];
      for (const [path, value] of constWritesByPath(field, activeVariant)) {
        cleanedFlat[path] = value;
      }
    }
  }

  const prepared: Record<string, unknown> = unflattenValues(cleanedFlat);
  keepEmptiedRequiredContainers(prepared, formValues, fields, sentinels);
  // Hidden by the form and left out by Apply (lifetime's `after` unless cleanup is eventually)
  dropUnaskedFields(fields, prepared);
  return prepared;
}

/**
 * Pruning drops a container whose fields were all cleared, but Apply keeps a required one
 * (such as `wait: {}`). Puts it back so validation reports what is wrong inside it, instead of the
 * container itself being missing ("must have required property 'wait'").
 */
function keepEmptiedRequiredContainers(
  prepared: Record<string, unknown>,
  formValues: Record<string, unknown>,
  fields: FormFieldDescriptor[],
  sentinels: Record<string, unknown>,
): void {
  const walk = (list: FormFieldDescriptor[], parentPresent: boolean): void => {
    for (const field of list) {
      if (field.kind === "section") {
        walk(field.children, parentPresent);
        continue;
      }
      if (field.kind !== "object" && field.kind !== "one-of") continue;

      const isRoot: boolean = field.path === ROOT_ONE_OF_PATH;
      const value = getNestedValue(formValues, field.path);
      // A switch to a map option leaves "" until an entry is typed; Apply commits it as `{}`
      const emptiedMap =
        value === "" &&
        field.kind === "one-of" &&
        isOwnPathMap(
          field,
          field.variants[selectedVariantIndexFromSentinels(field, sentinels, formValues)],
        );
      if (
        !isRoot &&
        parentPresent &&
        field.required &&
        (isObjectNotArray(value) || emptiedMap) &&
        getNestedValue(prepared, field.path) === undefined
      ) {
        setNestedPath(prepared, field.path, {});
      }
      const present: boolean = isRoot || getNestedValue(prepared, field.path) !== undefined;

      if (field.kind === "object") {
        walk(field.children, present);
      } else {
        const selected: number = selectedVariantIndexFromSentinels(field, sentinels, formValues);
        const variant: (typeof field.variants)[number] | undefined = field.variants[selected];
        // A switch to a list option (listen's `any`) leaves "" until an entry is added; Apply
        // commits it as `[]` (`any: []` listens to any event).
        if (variant?.presenceKeyHoldsList && variant.presenceKey !== undefined && present) {
          const keyPath = joinPath(oneOfValuePath(field.path), variant.presenceKey);
          if (getNestedValue(formValues, keyPath) === "") setNestedPath(prepared, keyPath, []);
        }
        if (variant) walk(variant.fields, present);
      }
    }
  };
  walk(fields, true);
}

// ---------------------------------------------------------------------------
// Hierarchy & Optional Section Utilities
// ---------------------------------------------------------------------------

/**
 * Checks whether an optional section/object contains any populated leaf values.
 * Returns true if all keys under sectionPath are absent, empty string, null, or empty object/array.
 */
export function isSectionEmpty(sectionPath: string, formValues: Record<string, unknown>): boolean {
  const section: unknown = sectionPath ? getNestedValue(formValues, sectionPath) : undefined;
  const flat =
    sectionPath && section !== undefined
      ? flattenTask({ [sectionPath]: section })
      : flattenTask(formValues);
  const prefix = sectionPath ? `${sectionPath}.` : "";

  for (const [key, val] of Object.entries(flat)) {
    if (sectionPath === "" || key === sectionPath || key.startsWith(prefix)) {
      if (isReservedPath(key)) {
        continue;
      }
      if (val !== "" && val !== null && val !== undefined) {
        if (typeof val === "object" && Object.keys(val as object).length === 0) {
          continue;
        }
        return false;
      }
    }
  }

  return true;
}

/**
 * Collects all optional ancestor paths for field descriptors.
 * A section is optional when its descriptor has `required: false`.
 */
export function buildOptionalSectionSet(fields: FormFieldDescriptor[]): Set<string> {
  const optionalSections = new Set<string>();
  forEachField(fields, (d) => {
    const isSection = d.kind === "object" || d.kind === "section" || d.kind === "one-of";
    if (isSection && !d.required && d.path && !d.path.startsWith("__")) {
      optionalSections.add(d.path);
    }
  });
  return optionalSections;
}

/**
 * Collects field paths belonging exclusively to inactive oneOf variants.
 */
function collectInactiveVariantPaths(
  fields: FormFieldDescriptor[],
  sentinels: Record<string, unknown>,
  formValues: Record<string, unknown>,
): Set<string> {
  const inactivePaths = new Set<string>();

  forEachField(fields, (d) => {
    if (d.kind !== "one-of") return;
    const activeIdx = selectedVariantIndexFromSentinels(d, sentinels, formValues);
    const activeVariant = d.variants[activeIdx];
    const activePaths = new Set(activeVariant ? collectLeafKinds(activeVariant.fields).keys() : []);

    d.variants.forEach((variant, idx) => {
      if (idx === activeIdx) return;
      for (const p of collectLeafKinds(variant.fields).keys()) {
        if (!activePaths.has(p)) {
          inactivePaths.add(p);
        }
      }
    });
  });

  return inactivePaths;
}

/**
 * Collects the form paths of every discriminator written via `constWrites`
 * across all oneOf fields and variants.
 */
function collectConstWritePaths(fields: FormFieldDescriptor[]): Set<string> {
  const paths = new Set<string>();
  forEachField(fields, (d) => {
    if (d.kind !== "one-of") return;
    for (const variant of d.variants) {
      for (const path of constWritesByPath(d, variant).keys()) paths.add(path);
    }
  });
  return paths;
}

const DISCRIMINATOR_SCHEMA_PATH = /^(.*\/oneOf\/\d+)\/properties\/[^/]+\/const$/;

/**
 * Returns the schema-path prefixes of oneOf branches whose discriminator `const` failed.
 * Those branches are not the active variant, so every error from them is noise even
 * when it shares a field path with the active branch.
 */
function collectMismatchedBranchPrefixes(
  ajvErrors: ErrorObject[],
  constWritePaths: Set<string>,
): string[] {
  const prefixes = new Set<string>();
  for (const err of ajvErrors) {
    if (err.keyword !== "const") {
      continue;
    }
    const match = DISCRIMINATOR_SCHEMA_PATH.exec(err.schemaPath);
    const fieldPath = ajvErrorToFieldPath(err);
    if (match?.[1] && fieldPath && constWritePaths.has(fieldPath)) {
      prefixes.add(match[1]);
    }
  }
  return [...prefixes];
}

// ---------------------------------------------------------------------------
// Error Mapping & Extraction
// ---------------------------------------------------------------------------

/**
 * Converts an Ajv ErrorObject into a dot-notation form path.
 */
export function ajvErrorToFieldPath(error: ErrorObject): string | undefined {
  let path = pointerToDotPath(error.instancePath);

  if (error.keyword === "required") {
    const missingProp = getMissingProperty(error);
    if (missingProp) {
      path = joinPath(path, missingProp);
    }
  }

  return path || undefined;
}

/** Whether an Ajv error is a runtime-expression branch's pattern check (`${…}`). */
function isExpressionPatternError(error: ErrorObject): boolean {
  return (
    error.keyword === "pattern" &&
    (error.params as { pattern?: unknown }).pattern === RUNTIME_EXPRESSION_PATTERN.source
  );
}

/**
 * Whether the error applies to the field variant shown. Filters out errors from other
 * branches (e.g., "must be object" for string fields, or expression pattern errors for
 * URI fields with expression alternatives).
 */
export function belongsToShownOption(
  error: ErrorObject,
  field: FormFieldDescriptor | undefined,
): boolean {
  if (field?.kind !== "string") return true;
  if (error.keyword === "type" && (error.params as { type?: unknown }).type === "object") {
    return false;
  }
  return field.hasExpressionAlternative !== true || !isExpressionPatternError(error);
}

/**
 * The errors with `format` checks ahead of `pattern` ones, so a path whose first error wins shows
 * `must match format "uri-template"` rather than a regular expression. Otherwise in Ajv's order.
 */
export function readableFirst(errors: readonly ErrorObject[]): ErrorObject[] {
  // `${…}` reads as what it asks for; other patterns are URI regular expressions.
  const rank = (error: ErrorObject): number =>
    error.keyword === "pattern" && !isExpressionPatternError(error) ? 1 : 0;
  return [...errors].sort((a, b) => rank(a) - rank(b));
}

/**
 * The message for an Ajv error on `field`: Ajv's own, except a failed `not: { enum }`, which Ajv
 * words as "must NOT be valid" without saying what is forbidden.
 */
export function errorMessage(
  error: ErrorObject,
  field: FormFieldDescriptor | undefined,
): string | undefined {
  if (error.keyword === "not" && field?.kind === "string" && field.notOneOf !== undefined) {
    return `must not be one of: ${field.notOneOf.join(", ")}`;
  }
  return error.message;
}

/**
 * Extracts, filters, and maps Ajv errors into a dot-notation field path -> error message record.
 */
export function extractFieldErrors(
  ajvErrors: ErrorObject[] | null | undefined,
  formValues: Record<string, unknown>,
  fields: FormFieldDescriptor[] = [],
  sentinels: Record<string, unknown> = {},
  scopedPath?: string,
): Record<string, string> {
  if (!ajvErrors || ajvErrors.length === 0) {
    return {};
  }

  const optionalSections = buildOptionalSectionSet(fields);
  const inactiveVariantPaths = collectInactiveVariantPaths(fields, sentinels, formValues);
  const mismatchedBranches = collectMismatchedBranchPrefixes(
    ajvErrors,
    collectConstWritePaths(fields),
  );
  const result: Record<string, string> = {};
  // The fields on screen: variants of one one-of share paths (an endpoint's URI and Expression).
  const shownFields = buildActiveFormView(fields, sentinels, formValues).leaves;

  for (const err of readableFirst(ajvErrors)) {
    // Suppress general oneOf / anyOf noise
    if (err.keyword === "oneOf" || err.keyword === "anyOf") {
      continue;
    }

    // Suppress errors from oneOf branches whose discriminator does not match the
    // active variant, even if they share a field path with the active branch
    if (mismatchedBranches.some((prefix) => err.schemaPath.startsWith(`${prefix}/`))) {
      continue;
    }

    const fieldPath = ajvErrorToFieldPath(err);
    if (!fieldPath) {
      continue;
    }

    // Suppress errors from inactive oneOf variants
    if (inactiveVariantPaths.has(fieldPath)) {
      continue;
    }

    // Optional section check: if any ancestor optional section is completely empty,
    // suppress required errors within that section
    if (err.keyword === "required") {
      let isAncestorOptionalAndEmpty = false;
      for (const sectionPath of optionalSections) {
        if (isAtOrBelow(fieldPath, sectionPath)) {
          if (isSectionEmpty(sectionPath, formValues)) {
            isAncestorOptionalAndEmpty = true;
            break;
          }
        }
      }
      if (isAncestorOptionalAndEmpty) {
        continue;
      }
    }

    // Scoped blur validation: if scopedPath is provided, only include errors for that path
    // or its immediate parent section
    if (scopedPath) {
      const parentSection = getParentPath(scopedPath);
      const matchesField = fieldPath === scopedPath;
      const matchesSection = parentSection !== "" && isAtOrBelow(fieldPath, parentSection);
      if (!matchesField && !matchesSection) {
        continue;
      }
    }

    const shownField = shownFields.get(fieldPath);
    if (!belongsToShownOption(err, shownField)) {
      continue;
    }

    const message = errorMessage(err, shownField);
    if (message && !result[fieldPath]) {
      result[fieldPath] = message;
    }
  }

  return result;
}
