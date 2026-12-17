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
import { ChevronDown, ChevronRight } from "lucide-react";
import { useFieldArray, useFormContext } from "react-hook-form";
import { useI18n } from "@openworkflowspec/i18n";
import {
  type FormFieldDescriptor,
  type MapField,
  type ObjectField,
  type OneOfField,
  type OrderedMapField,
  ROOT_ONE_OF_PATH,
} from "../../core/schemaToFormFields";
import { FieldControl, type FieldControlProps } from "./FieldControl";
import {
  useTaskFormContext,
  filterReadOnlyFields,
  prefixFields,
  useSelectedVariant,
  variantFieldsOf,
} from "./taskFormContext";
import { LevelErrors } from "./validation";
import { useFieldChanged } from "../EditSession";
import { FieldLabel, HelpTooltip, RequiredMark } from "./FieldLabel";
import { VariantPicker } from "./VariantPicker";
import { KeyValueMapField } from "./customFields/KeyValueMapField";
import { DrillRow } from "./drill/DrillRow";
import { FieldList } from "./FieldList";
import { RemoveFieldButton } from "./removeField";
import { InlineLevelsContext, useDrill } from "./drill/DrillContext";
import { isInlineLevel, isTaskTypeField, rendersAsDrillRow, STRUCTURED_KINDS } from "./drill/drill";
import { EventFilterListField } from "./eventFilters/EventFilterListField";
import { KeyedObjectsField } from "./customFields/KeyedObjectsField";
import { captionId } from "./customFields/fieldHelpers";

/* useFieldArry's per entry key, not 'id': (an entry name could be 'id') */
export const RHF_ENTRY_KEY = "__rhfEntryKey";

// ---------------------------------------------------------------------------
// FormField — single form row (label + optional tooltip + control)
// ---------------------------------------------------------------------------

export type FormFieldProps = {
  field: FormFieldDescriptor;
};

export function FormField({ field }: FormFieldProps) {
  if (field.kind === "section") {
    return <DrillRow field={field} />;
  }
  if (field.kind === "object") {
    return <ObjectFieldRow field={field} />;
  }
  if (field.kind === "one-of") {
    return <OneOfFieldRow field={field} />;
  }
  if (field.kind === "map") {
    return <MapFieldRow field={field} />;
  }
  if (field.kind === "ordered-map") {
    return <OrderedMapRow field={field} />;
  }
  if (field.kind === "event-filter-list") {
    return <EventFilterListField field={field} />;
  }
  if (field.kind === "keyed-objects") {
    return <KeyedObjectsField field={field} />;
  }

  return <PlainFieldRow field={field} />;
}

function PlainFieldRow({ field }: { field: PlainField }) {
  // Boolean controls render as <button role="switch"> — htmlFor→<button> is
  // not a valid DOM association. Skip the id linkage for booleans.
  const fieldId = `field-${field.path.replace(/\./g, "-")}`;
  const controlId = field.kind === "boolean" ? undefined : fieldId;
  const changed = useFieldChanged(field.path);
  return (
    <div className="dec-form-field">
      <FieldLabel
        {...(controlId !== undefined ? { htmlFor: controlId } : {})}
        label={field.label}
        required={field.required}
        changed={changed}
        fieldPath={field.path}
        {...(field.description !== undefined ? { description: field.description } : {})}
      />
      {field.kind === "string" && field.caption !== undefined && (
        <p className="dec-form-field-caption" id={captionId(fieldId)}>
          {field.caption}
        </p>
      )}
      <div className="dec-form-field-control">
        <FieldControl field={field} {...(controlId !== undefined ? { id: controlId } : {})} />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// OrderedMapRow — one group per entry of a `switch` shaped list
// Renders an ordered map (like switch cases) as collapsible groups.
// Each entry shows: index number, user-defined name, and editable fields.
// Uses useFieldArray to efficiently track structural changes only.
// ---------------------------------------------------------------------------

function OrderedMapRow({ field }: { field: OrderedMapField }) {
  const [expanded, setExpanded] = React.useState(true);
  const { isReadOnly } = useTaskFormContext();
  const { control, getValues } = useFormContext<Record<string, unknown>>();
  const { t } = useI18n();

  // `useFieldArray` rather than `useWatch`: it re-renders on structural changes to the list only, not on every keystroke inside an entry.
  // Will be used for add/reorder/delete (`append`/`remove`/`move`) later.
  const { fields: entries } = useFieldArray({
    control,
    name: field.path as never,
    // Default is `id`, which would collide with a case someone named `id`.
    keyName: RHF_ENTRY_KEY,
  });

  function handleToggle() {
    setExpanded((open) => !open);
  }

  const values = (getValues(field.path) ?? []) as unknown[];

  const rows = entries.flatMap((entry, index) => {
    const record = values[index];
    if (record === null || typeof record !== "object" || Array.isArray(record)) {
      return [];
    }
    const [name] = Object.keys(record);
    if (name === undefined) {
      return [];
    }

    const value = (record as Record<string, unknown>)[name];
    const entryData =
      value !== null && typeof value === "object" && !Array.isArray(value)
        ? (value as Record<string, unknown>)
        : {};

    // Filter while the paths are still relative to this entry, then re-root.
    const visible = isReadOnly
      ? filterReadOnlyFields(field.itemFields, entryData)
      : field.itemFields;

    return [
      {
        key: String((entry as unknown as Record<string, unknown>)[RHF_ENTRY_KEY]),
        index,
        name,
        fields: prefixFields(visible, `${field.path}.${index}.${name}`),
      },
    ];
  });

  if (isReadOnly && rows.length === 0) return null;
  return (
    <div className="dec-form-ordered-map">
      <div className="dec-form-object-header">
        <button
          type="button"
          className="dec-form-object-toggle"
          onClick={handleToggle}
          aria-expanded={expanded}
        >
          {expanded ? (
            <ChevronDown className="dec-form-object-chevron" aria-hidden="true" />
          ) : (
            <ChevronRight className="dec-form-object-chevron" aria-hidden="true" />
          )}
          <span className="dec-form-object-label">{field.label}</span>
          <RequiredMark required={field.required} spaced />
          <span className="dec-form-ordered-map-count">
            {" "}
            {rows.length} {t(rows.length === 1 ? "sidebar.field.item" : "sidebar.field.items")}
          </span>
        </button>
        {field.description !== undefined && (
          <HelpTooltip label={field.label} description={field.description} />
        )}
      </div>

      {expanded && (
        <div className="dec-form-object-children">
          {rows.map((row) => (
            <fieldset key={row.key} className="dec-form-ordered-map-item">
              <legend className="dec-form-ordered-map-legend">
                <span className="dec-form-ordered-map-index">{row.index + 1}</span>
                <span className="dec-form-ordered-map-name">{row.name}</span>
              </legend>
              <InlineLevelsContext.Provider value={true}>
                {row.fields.map((child) => (
                  <FormField key={child.path} field={child} />
                ))}
              </InlineLevelsContext.Provider>
            </fieldset>
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------
// ObjectFieldRow / MapFieldRow — renders as drill row or inline based on context
// ------------------------------------------------------------------------------

// Renders an object field as either a drill row or, inline, a group under a heading.
function ObjectFieldRow({ field }: { field: ObjectField }) {
  const inline = React.useContext(InlineLevelsContext);
  if (rendersAsDrillRow(field, inline)) return <DrillRow field={field} />;
  return <InlineObjectGroup field={field} />;
}

// Renders a map field as either a drill row or inline key-value editor.
function MapFieldRow({ field }: { field: MapField }) {
  const inline = React.useContext(InlineLevelsContext);
  const { levelPath } = useDrill();
  if (rendersAsDrillRow(field, inline)) return <DrillRow field={field} />;
  // A map opened as its own level is already named by the breadcrumb.
  return <KeyValueMapField field={field} showLabel={levelPath !== field.path} />;
}

// An object shown in place: a plain group heading naming it, then its fields.
// The task's own type object (`listen`, `emit`…) has no heading: the panel header names the type.
function InlineObjectGroup({ field }: { field: ObjectField }) {
  const { isReadOnly, taskData } = useTaskFormContext();
  const headingId = React.useId();
  const headless = isTaskTypeField(field);

  const children = React.useMemo(
    () => (headless ? withTaskTypeHelp(field) : field.children),
    [headless, field],
  );
  const visibleChildren = isReadOnly ? filterReadOnlyFields(children, taskData) : children;

  // In read-only mode drop the whole group if nothing inside has a value
  if (isReadOnly && visibleChildren.length === 0) return null;

  const body = (
    <>
      <LevelErrors path={field.path} />
      {/* Below an inline object, objects drill, unless one is its only child. */}
      <InlineLevelsContext.Provider value={isInlineLevel(visibleChildren)}>
        <FieldList fields={visibleChildren} atLeastOne={field.atLeastOne} />
      </InlineLevelsContext.Provider>
    </>
  );
  if (headless) return <div className="dec-form-group">{body}</div>;
  return (
    <section className="dec-form-group" aria-labelledby={headingId}>
      <GroupHeading
        id={headingId}
        label={field.label}
        required={field.required}
        fieldPath={field.path}
        {...(field.description !== undefined ? { description: field.description } : {})}
      />
      {body}
    </section>
  );
}

/**
 * A headless task-type object's help would be lost with its heading. When the object holds one
 * field that has no help of its own, that help describes the field (raise › error: "The definition
 * of the error to raise."), so the field takes it.
 */
function withTaskTypeHelp(field: ObjectField): FormFieldDescriptor[] {
  const [only, ...rest] = field.children;
  if (only === undefined || rest.length > 0) return field.children;
  if (only.description !== undefined || field.description === undefined) return field.children;
  return [{ ...only, description: field.description }];
}

/** A plain heading over a group of fields: an inline object's, or the top level's Flow. */
export function GroupHeading({
  id,
  label,
  required = false,
  description,
  fieldPath,
}: {
  id?: string;
  label: string;
  required?: boolean;
  description?: string;
  /** The field this heading names: its ✕ goes at the heading's end when it is removable. */
  fieldPath?: string;
}) {
  return (
    <h4 id={id} className="dec-form-group-heading">
      {label}
      <RequiredMark required={required} />
      {description !== undefined && <HelpTooltip label={label} description={description} />}
      <RemoveFieldButton path={fieldPath} />
    </h4>
  );
}

// ---------------------------------------------------------------------------
// OneOfFieldRow — inline (picker + the chosen variant's fields) or a drill row
// ---------------------------------------------------------------------------

type PlainField = FieldControlProps["field"];

function isPlainField(field: FormFieldDescriptor): field is PlainField {
  return !STRUCTURED_KINDS.has(field.kind);
}

/**
 * A one-of whose chosen variant is one value, shown in place: a single field under the one-of's
 * label, its type picker above the value.
 */
function SingleValueOneOf({
  field,
  value,
  label,
  description = label === undefined ? field.description : undefined,
}: {
  field: OneOfField;
  value: PlainField | undefined;
  label?: string | undefined;
  description?: string | undefined;
}) {
  const controlId =
    value === undefined || value.kind === "boolean"
      ? undefined
      : `field-${value.path.replace(/\./g, "-")}`;

  const changed = useFieldChanged(field.path);

  return (
    <div className="dec-form-field">
      <FieldLabel
        {...(controlId !== undefined ? { htmlFor: controlId } : {})}
        label={label ?? field.label}
        required={label === undefined && field.required}
        changed={changed}
        fieldPath={field.path}
        {...(description !== undefined ? { description } : {})}
      />
      <div className="dec-form-field-control dec-form-single-value-oneof">
        <VariantPicker field={field} compact label={label} />
        {value !== undefined && (
          <FieldControl field={value} {...(controlId !== undefined ? { id: controlId } : {})} />
        )}
      </div>
      <LevelErrors path={field.path} />
    </div>
  );
}

function OneOfFieldRow({ field }: { field: OneOfField }) {
  const { t } = useI18n();
  const inline = React.useContext(InlineLevelsContext);
  const label = isTaskTypeField(field) ? t("sidebar.field.taskOption") : undefined;
  const help =
    label !== undefined && field.path !== ROOT_ONE_OF_PATH ? field.description : undefined;
  const { isReadOnly, taskData } = useTaskFormContext();
  const variant = field.variants[useSelectedVariant(field)];
  // The chosen variant's fields as shown: read-only keeps only those with a value.
  const shownFields = React.useMemo(() => {
    if (!variant) return [];
    const fields = variantFieldsOf(field, variant);
    return isReadOnly ? filterReadOnlyFields(fields, taskData) : fields;
  }, [field, variant, isReadOnly, taskData]);

  // One-ofs are transparent for position, except key combinations: they stand for one object,
  // so their fields are laid out like an inline object's children.
  const fieldsInline = field.keyCombinations ? isInlineLevel(shownFields) : inline;

  // A single-variant one-of has nothing to pick, so its fields stand in for it.
  if (field.variants.length <= 1) {
    return (
      <>
        <LevelErrors path={field.path} />
        <div className="dec-form-oneof-children">
          <InlineLevelsContext.Provider value={fieldsInline}>
            <FieldList
              fields={shownFields}
              ownerPath={field.path}
              atLeastOne={variant?.atLeastOne}
            />
          </InlineLevelsContext.Provider>
        </div>
      </>
    );
  }

  const [only, ...rest] = shownFields;
  if (rendersAsDrillRow(field, inline)) {
    // Map variants show entry count; single values show after variant name
    const isOwnMap = rest.length === 0 && only?.kind === "map" && only.path === field.path;
    const valuePath =
      rest.length === 0 && only !== undefined && isPlainField(only) ? only.path : undefined;
    return (
      <DrillRow
        field={field}
        variantLabel={variant?.label ?? ""}
        countEntries={isOwnMap}
        {...(valuePath !== undefined ? { variantValuePath: valuePath } : {})}
      />
    );
  }
  // A single value is edited in place, under the one-of's own label.
  if (only === undefined || (rest.length === 0 && isPlainField(only))) {
    return <SingleValueOneOf field={field} value={only} label={label} description={help} />;
  }

  // Inline: variant fields replace one-of position
  return (
    <div className="dec-form-oneof-group">
      <VariantPicker field={field} label={label} description={help} />
      <LevelErrors path={field.path} />
      {shownFields.length > 0 && (
        <div className="dec-form-oneof-children">
          <InlineLevelsContext.Provider value={fieldsInline}>
            <FieldList
              fields={shownFields}
              ownerPath={field.path}
              atLeastOne={variant?.atLeastOne}
            />
          </InlineLevelsContext.Provider>
        </div>
      )}
    </div>
  );
}
