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
import { Controller, useFormContext, useFormState } from "react-hook-form";
import { useI18n } from "@openworkflowspec/i18n";
import { Textarea } from "../ui/textarea";
import {
  RUNTIME_EXPRESSION_PATTERN,
  type ContentFormat,
  type JsonField,
} from "../../../core/schemaToFormFields";
import { parseText, valueToText } from "./innerObjectText";
import { useTaskFormContext } from "../taskFormContext";
import { useFieldError, FieldWithError } from "./fieldHelpers";
import { getNestedValue } from "../../../core/taskDraft";
import { innerTextPath } from "../sentinels";

/** What the field stores for `raw`: the parsed value, `""` when blank, else the trimmed text. */
function textToValue(raw: string, format: ContentFormat): unknown {
  const trimmed = raw.trim();
  if (trimmed === "") return "";
  try {
    return parseText(trimmed, format);
  } catch {
    // Not valid yet: the raw text, so RHF reflects the in-progress edit
    return trimmed;
  }
}

/** The typed text, while it still describes `value` (a switch, ✕ or setValue may have replaced it). */
function liveTypedText(typed: unknown, value: unknown, format: ContentFormat): string | undefined {
  if (typeof typed !== "string") return undefined;
  return JSON.stringify(textToValue(typed, format)) === JSON.stringify(value) ? typed : undefined;
}

// ---------------------------------------------------------------------------
// StructuredValueField — textarea that stores an arbitrary parsed value
// ---------------------------------------------------------------------------

export type StructuredValueFieldProps = {
  field: JsonField;
  id?: string | undefined;
};

export function StructuredValueField({ field, id }: StructuredValueFieldProps) {
  const { control, getValues, getFieldState, setValue } = useFormContext<Record<string, unknown>>();
  const { validateField } = useTaskFormContext();
  const { t } = useI18n();
  const errorMessage = useFieldError(field.path);
  // An expression string is stale only when an Expression variant beside this one holds it;
  // elsewhere (an HTTP `body`, `schema.document`) it is the field's own value.
  const isStaleExpression = (value: unknown): boolean =>
    field.hasExpressionSibling === true &&
    typeof value === "string" &&
    RUNTIME_EXPRESSION_PATTERN.test(value);

  // Watch defaultValues identity: it changes on every form.reset()
  const { defaultValues } = useFormState({ control });

  // The text as typed, kept in RHF so leaving the level and coming back doesn't re-print it.
  const textPath = innerTextPath(field.path);

  const [text, setText] = React.useState(() => {
    const live = getValues(field.path as never) as unknown;
    const typed = liveTypedText(getValues(textPath as never), live, field.format);
    if (typed !== undefined) return typed;
    const wasDirtied = getFieldState(field.path as never).isDirty;

    // Stale expression string after Expression→Data kind-boundary switch
    if (!wasDirtied && isStaleExpression(live)) {
      return "";
    }

    // Field was explicitly set (snapshot restore or cleared)
    if (wasDirtied) {
      return live !== undefined ? valueToText(live, field.format) : "";
    }

    // Committed structured value (live was set by Controller mount from defaults)
    if (live !== undefined) {
      return valueToText(live, field.format);
    }

    // Fall back to defaultValues
    const fromDefault = defaultValues ? getNestedValue(defaultValues, field.path) : undefined;
    if (isStaleExpression(fromDefault)) {
      return "";
    }
    return valueToText(fromDefault, field.format);
  });

  // Re-initialise text when the task changes
  const prevDefaultValuesRef = React.useRef(defaultValues);
  const prevFormatRef = React.useRef(field.format);
  const prevPathRef = React.useRef(field.path);
  React.useEffect(() => {
    const formatOrPathChanged =
      field.format !== prevFormatRef.current || field.path !== prevPathRef.current;
    if (defaultValues === prevDefaultValuesRef.current && !formatOrPathChanged) return;
    prevDefaultValuesRef.current = defaultValues;
    prevFormatRef.current = field.format;
    prevPathRef.current = field.path;

    const fromDefault = defaultValues ? getNestedValue(defaultValues, field.path) : undefined;
    if (isStaleExpression(fromDefault)) {
      setText("");
      return;
    }
    setText(valueToText(fromDefault, field.format));
    // The effect intentionally reads `prevDefaultValuesRef`, `prevFormatRef`,
    // and `prevPathRef` as mutable ref containers — refs are stable objects and
    // must NOT be in the dependency array (they never change identity, so adding
    // them would not trigger the effect; and their `.current` mutations are the
    // side-effect, not the trigger). The deps are exactly the reactive values
    // that should re-run the effect: `defaultValues`, `field.format`, `field.path`.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultValues, field.format, field.path]);

  return (
    <Controller
      name={field.path}
      control={control}
      render={({ field: rhfField }) => {
        // Push the parsed value into RHF on every keystroke so the form is
        // always up to date — Apply does not trigger blur, so waiting until
        // blur to call onChange would lose edits that haven't been blurred.
        const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
          const raw = e.target.value;
          setText(raw);
          setValue(textPath, raw);
          rhfField.onChange(textToValue(raw, field.format));
        };

        return (
          <FieldWithError errorMessage={errorMessage}>
            <Textarea
              id={id}
              value={text}
              onChange={handleChange}
              placeholder={field.isArray ? t("sidebar.json.arrayPlaceholder") : undefined}
              onBlur={() => {
                rhfField.onBlur();
                validateField?.(field.path);
              }}
              className="dec-form-scrollable-textarea dec-form-structured-value-textarea"
              aria-invalid={errorMessage !== undefined || undefined}
            />
          </FieldWithError>
        );
      }}
    />
  );
}
