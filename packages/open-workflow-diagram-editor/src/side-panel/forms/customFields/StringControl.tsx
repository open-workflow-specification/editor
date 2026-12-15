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
import { Controller, useWatch } from "react-hook-form";
import { Input } from "../ui/input";
import { Textarea } from "../ui/textarea";
import { RUNTIME_EXPRESSION_PATTERN, type StringField } from "../../../core/schemaToFormFields";
import { useTaskFormContext } from "../taskFormContext";
import { captionId, useFieldError, FieldWithError } from "./fieldHelpers";
import { ScrollableTextField } from "./ScrollableTextField";

// ---------------------------------------------------------------------------
// StringControl — single-line or multiline string input
// ---------------------------------------------------------------------------

export type StringControlProps = {
  field: StringField;
  id?: string;
};

export function StringControl({ field, id }: StringControlProps) {
  // Multiline strings are handled by the dedicated scrollable custom field.
  if (field.multiline) {
    return <ScrollableTextField field={field} {...(id !== undefined ? { id } : {})} />;
  }

  return <SingleLineStringControl field={field} {...(id !== undefined ? { id } : {})} />;
}

function SingleLineStringControl({ field, id }: StringControlProps) {
  const { validateField } = useTaskFormContext();
  const errorMessage = useFieldError(field.path);
  // A single-line input strips line breaks from its value, so text that has some (converted
  // from a multiline inline array) is shown and edited as a textarea. Once shown, the textarea
  // stays, so deleting the last line break keeps focus.
  const watched = useWatch({ name: field.path }) as unknown;
  const hasLineBreaks: boolean = typeof watched === "string" && /[\r\n]/.test(watched);
  const [showsLineBreaks, setShowsLineBreaks] = React.useState<boolean>(hasLineBreaks);
  if (hasLineBreaks && !showsLineBreaks) setShowsLineBreaks(true);
  const placeholder =
    field.placeholder ?? field.defaultValue ?? (field.isRuntimeExpression ? "${...}" : undefined);

  return (
    <Controller
      name={field.path}
      render={({ field: rhfField, fieldState }) => {
        const live = rhfField.value as unknown;
        let inputValue = typeof live === "string" ? live : "";
        const looksLikeExpression = RUNTIME_EXPRESSION_PATTERN.test(inputValue);

        // Blank stale cross-variant data: an expression-only field does not show a
        // committed literal left over from another variant.
        if (
          field.isRuntimeExpression &&
          typeof live === "string" &&
          !fieldState.isDirty &&
          !looksLikeExpression
        ) {
          inputValue = "";
        }

        // A merged literal/expression field is styled as an expression while its
        // live value looks like one.
        const isExpressionStyled =
          field.isRuntimeExpression ||
          (field.hasExpressionAlternative === true && looksLikeExpression);

        const sharedProps = {
          id,
          value: inputValue,
          onChange: rhfField.onChange,
          onBlur: () => {
            rhfField.onBlur();
            validateField?.(field.path);
          },
          placeholder,
          "aria-invalid": errorMessage !== undefined || undefined,
          ...(field.caption !== undefined && id !== undefined
            ? { "aria-describedby": captionId(id) }
            : {}),
        };

        return (
          <FieldWithError errorMessage={errorMessage}>
            {showsLineBreaks ? (
              <Textarea {...sharedProps} className="dec-form-scrollable-textarea" />
            ) : (
              <Input
                {...sharedProps}
                className={isExpressionStyled ? "dec-form-expression-input" : undefined}
              />
            )}
          </FieldWithError>
        );
      }}
    />
  );
}
