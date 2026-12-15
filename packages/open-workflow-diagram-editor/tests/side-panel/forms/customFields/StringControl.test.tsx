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

import { describe, it, expect, vi } from "vitest";
import * as React from "react";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm, type UseFormReturn } from "react-hook-form";
import { I18nProvider } from "@openworkflowspec/i18n";
import { en } from "../../../../src/i18n/locales/en";
import { StringControl } from "../../../../src/side-panel/forms/customFields/StringControl";
import {
  TaskFormContext,
  type TaskFormContextType,
} from "../../../../src/side-panel/forms/taskFormContext";
import type { StringField } from "../../../../src/core/schemaToFormFields";

// ---------------------------------------------------------------------------
// Fixtures
// ---------------------------------------------------------------------------

const uriField: StringField = {
  kind: "string",
  path: "emit.event.with.source",
  label: "URI",
  required: true,
  multiline: false,
  isRuntimeExpression: false,
  placeholder: "https://example.com/api/{id}",
};

const exprField: StringField = {
  kind: "string",
  path: "emit.event.with.source",
  label: "Expression",
  required: true,
  multiline: false,
  isRuntimeExpression: true,
  placeholder: "${...}",
};

const taskFormContextValue: TaskFormContextType = {
  isReadOnly: false,
  siblingTaskNames: [],
  taskData: {},
};

function getInput() {
  return screen.getByRole("textbox") as HTMLInputElement;
}

// ---------------------------------------------------------------------------
// Wrappers
// ---------------------------------------------------------------------------

function TwoPhaseWrapper({
  initialField,
  targetField,
  defaultValues,
  triggerRef,
  onSwitch,
}: {
  initialField: StringField;
  targetField: StringField;
  defaultValues: Record<string, unknown>;
  triggerRef: React.MutableRefObject<(() => void) | undefined>;
  onSwitch?: (form: ReturnType<typeof useForm>) => void;
}) {
  const form = useForm<Record<string, unknown>>({ defaultValues });
  const [phase, setPhase] = React.useState<"initial" | "target">("initial");

  React.useLayoutEffect(() => {
    triggerRef.current = () => {
      onSwitch?.(form);
      setPhase("target");
    };
  });

  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider value={taskFormContextValue}>
        <FormProvider {...form}>
          {phase === "initial" && (
            <input {...form.register(initialField.path as never)} style={{ display: "none" }} />
          )}
          {phase === "target" && <StringControl field={targetField} />}
        </FormProvider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

function PlainWrapper({
  field,
  defaultValues,
  formRef,
  contextValue = taskFormContextValue,
  id,
}: {
  field: StringField;
  defaultValues: Record<string, unknown>;
  formRef?: React.MutableRefObject<UseFormReturn<Record<string, unknown>> | null>;
  contextValue?: TaskFormContextType;
  id?: string;
}) {
  const form = useForm<Record<string, unknown>>({ defaultValues });

  React.useLayoutEffect(() => {
    if (formRef) formRef.current = form;
  });

  return (
    <I18nProvider locale="en" dictionaries={{ en }}>
      <TaskFormContext.Provider value={contextValue}>
        <FormProvider {...form}>
          <StringControl field={field} {...(id !== undefined ? { id } : {})} />
        </FormProvider>
      </TaskFormContext.Provider>
    </I18nProvider>
  );
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe("StringControl — kind-boundary clear on variant switch", () => {
  it.each([
    {
      direction: "URI→Expression",
      initial: uriField,
      target: exprField,
      committedValue: "https://example.com",
      expectedPlaceholder: "${...}",
    },
  ])(
    "shows empty input when $direction: committed value from other variant is not shown",
    async ({ initial, target, committedValue, expectedPlaceholder }) => {
      const defaults = { emit: { event: { with: { source: committedValue } } } };
      const triggerRef = React.createRef() as React.MutableRefObject<(() => void) | undefined>;

      render(
        <TwoPhaseWrapper
          initialField={initial}
          targetField={target}
          defaultValues={defaults}
          triggerRef={triggerRef}
          onSwitch={(form) => {
            form.setValue(target.path as never, undefined as never, { shouldDirty: false });
          }}
        />,
      );

      await act(async () => {
        triggerRef.current?.();
      });

      expect(getInput().value).toBe("");
      expect(getInput().placeholder).toBe(expectedPlaceholder);
    },
  );

  it.each([
    {
      label: "committed URI",
      field: uriField,
      committedValue: "https://example.com/events",
    },
    {
      label: "committed expression",
      field: exprField,
      committedValue: "${.source}",
    },
  ])("shows the $label on normal task open (no variant switch)", ({ field, committedValue }) => {
    const defaults = { emit: { event: { with: { source: committedValue } } } };
    render(<PlainWrapper field={field} defaultValues={defaults} />);
    expect(getInput().value).toBe(committedValue);
  });

  it("plain string field (isRuntimeExpression=false) shows expression-like value as-is", () => {
    const plainField: StringField = {
      kind: "string",
      path: "with.authentication.bearer.token",
      label: "token",
      required: true,
      multiline: false,
      isRuntimeExpression: false,
    };
    const defaults = { with: { authentication: { bearer: { token: "${ .token }" } } } };
    render(<PlainWrapper field={plainField} defaultValues={defaults} />);
    expect(getInput().value).toBe("${ .token }");
  });

  it("shows restored URI snapshot when switching back to URI (snapshot restore via setValue)", async () => {
    const defaults = { emit: { event: { with: { source: "https://original.com" } } } };
    const triggerRef = React.createRef() as React.MutableRefObject<(() => void) | undefined>;

    render(
      <TwoPhaseWrapper
        initialField={exprField}
        targetField={uriField}
        defaultValues={defaults}
        triggerRef={triggerRef}
        onSwitch={(form) => {
          form.setValue(uriField.path as never, "https://original.com" as never, {
            shouldDirty: true,
          });
        }}
      />,
    );

    await act(async () => {
      triggerRef.current?.();
    });

    expect(getInput().value).toBe("https://original.com");
  });
});

describe("StringControl — one text field for a literal or an expression", () => {
  const mergedField: StringField = {
    kind: "string",
    path: "emit.event.with.source",
    label: "Source",
    required: false,
    multiline: false,
    isRuntimeExpression: false,
    hasExpressionAlternative: true,
  };
  const literalOnlyField: StringField = { ...mergedField, hasExpressionAlternative: false };

  // A loaded value is shown, never blanked, whichever alternative it fits.
  it.each([
    ["a literal", "https://example.com/events", false],
    ["an expression", "${ .source }", true],
  ])(
    "shows %s as it is, styled as an expression only for the expression",
    (_name, value, styled) => {
      render(
        <PlainWrapper
          field={mergedField}
          defaultValues={{ emit: { event: { with: { source: value } } } }}
        />,
      );
      expect(getInput().value).toBe(value);
      expect(getInput().classList.contains("dec-form-expression-input")).toBe(styled);
    },
  );

  it("styles the input as an expression while the typed text looks like one", async () => {
    const user = userEvent.setup();
    render(<PlainWrapper field={mergedField} defaultValues={{}} />);

    await user.type(getInput(), "${{ .a }");
    expect(getInput().value).toBe("${ .a }");
    expect(getInput().classList.contains("dec-form-expression-input")).toBe(true);

    await user.clear(getInput());
    await user.type(getInput(), "https://example.com");
    expect(getInput().classList.contains("dec-form-expression-input")).toBe(false);
  });

  it("never styles a field whose schema has no expression alternative", () => {
    render(
      <PlainWrapper
        field={literalOnlyField}
        defaultValues={{ emit: { event: { with: { source: "${ .source }" } } } }}
      />,
    );
    expect(getInput().value).toBe("${ .source }");
    expect(getInput().classList.contains("dec-form-expression-input")).toBe(false);
  });
});

describe("StringControl — stale value after form.reset()", () => {
  it("shows the new value after form.reset() with a different value", async () => {
    const defaults = { emit: { event: { with: { source: "${.url}" } } } };
    const formRef = { current: null } as React.MutableRefObject<UseFormReturn<
      Record<string, unknown>
    > | null>;

    render(<PlainWrapper field={exprField} defaultValues={defaults} formRef={formRef} />);
    expect(getInput().value).toBe("${.url}");

    await act(async () => {
      formRef.current!.reset({ emit: { event: { with: { source: "${.newUrl}" } } } });
    });

    expect(getInput().value).toBe("${.newUrl}");
  });
});

describe("StringControl — user interaction", () => {
  it("preserves user-typed value even when it does not match defaultValues", async () => {
    const user = userEvent.setup();
    const defaults = { emit: { event: { with: { source: "https://original.com" } } } };

    render(<PlainWrapper field={uriField} defaultValues={defaults} />);
    expect(getInput().value).toBe("https://original.com");

    await user.clear(getInput());
    await user.type(getInput(), "https://new.com");

    expect(getInput().value).toBe("https://new.com");
  });
});

describe("StringControl — text with line breaks", () => {
  it("shows it in a textarea with the line breaks kept, and edits without losing them", async () => {
    const user = userEvent.setup();
    const defaults = { emit: { event: { with: { source: "a: 1\nb: 2" } } } };

    render(<PlainWrapper field={uriField} defaultValues={defaults} />);

    const box = screen.getByRole("textbox") as HTMLTextAreaElement;
    expect(box.tagName).toBe("TEXTAREA");
    expect(box.value).toBe("a: 1\nb: 2");

    await user.type(box, "3");
    expect((screen.getByRole("textbox") as HTMLTextAreaElement).value).toBe("a: 1\nb: 23");
  });
  it.each([
    ["LF", "a\nb"],
    ["CR", "a\rb"],
    ["CRLF", "a\r\nb"],
  ])("switches to a textarea for %s line breaks", (_name, source) => {
    render(
      <PlainWrapper field={uriField} defaultValues={{ emit: { event: { with: { source } } } }} />,
    );

    expect(getInput().tagName).toBe("TEXTAREA");
  });

  it("switches to a textarea when line breaks arrive after the first render", () => {
    const formRef: React.MutableRefObject<UseFormReturn<Record<string, unknown>> | null> = {
      current: null,
    };
    const defaults = { emit: { event: { with: { source: "a" } } } };

    render(<PlainWrapper field={uriField} defaultValues={defaults} formRef={formRef} />);
    expect(getInput().tagName).toBe("INPUT");

    act(() => {
      formRef.current?.setValue("emit.event.with.source" as never, "a\nb" as never);
    });

    expect(getInput().tagName).toBe("TEXTAREA");
    expect(getInput().value).toBe("a\nb");
  });

  it("keeps the textarea after the last line break is deleted", async () => {
    const user = userEvent.setup();
    const defaults = { emit: { event: { with: { source: "a\nb" } } } };

    render(<PlainWrapper field={uriField} defaultValues={defaults} />);

    await user.click(screen.getByRole("textbox"));
    await user.keyboard("{Control>}{End}{/Control}{ArrowLeft}{ArrowLeft}{Delete}");

    const after = screen.getByRole("textbox") as HTMLTextAreaElement;
    expect(after.value).toBe("ab");
    expect(after.tagName).toBe("TEXTAREA");
  });

  it("validates the field on blur and exposes the error and aria attributes", async () => {
    const user = userEvent.setup();
    const validateField = vi.fn();
    const formRef: React.MutableRefObject<UseFormReturn<Record<string, unknown>> | null> = {
      current: null,
    };
    const captioned: StringField = { ...uriField, caption: "Caption" };
    const defaults = { emit: { event: { with: { source: "a\nb" } } } };

    render(
      <PlainWrapper
        field={captioned}
        defaultValues={defaults}
        formRef={formRef}
        id="source"
        contextValue={{ ...taskFormContextValue, validateField }}
      />,
    );

    const box = screen.getByRole("textbox");
    expect(box).not.toHaveAttribute("aria-invalid");
    expect(box).toHaveAttribute("aria-describedby", "source-caption");

    await user.click(box);
    await user.tab();
    expect(validateField).toHaveBeenCalledWith("emit.event.with.source");

    act(() => {
      formRef.current?.setError("emit.event.with.source", { message: "Bad value" });
    });
    expect(screen.getByRole("alert")).toHaveTextContent("Bad value");
    expect(screen.getByRole("textbox")).toHaveAttribute("aria-invalid", "true");
  });

  it("keeps a single-line input for text without line breaks", () => {
    const defaults = { emit: { event: { with: { source: "a: 1" } } } };

    render(<PlainWrapper field={uriField} defaultValues={defaults} />);

    expect(getInput().tagName).toBe("INPUT");
  });
});

describe("StringControl — schema default", () => {
  const eachField: StringField = {
    kind: "string",
    path: "for.each",
    label: "each",
    required: false,
    multiline: false,
    isRuntimeExpression: false,
    defaultValue: "item",
  };

  it("shows the default of an absent key as a placeholder, not a value", () => {
    render(<PlainWrapper field={eachField} defaultValues={{}} />);

    expect(getInput().value).toBe("");
    expect(getInput().placeholder).toBe("item");
  });

  it("prefers an explicit placeholder over the default", () => {
    render(
      <PlainWrapper
        field={{ ...eachField, placeholder: "https://example.com/api/{id}" }}
        defaultValues={{}}
      />,
    );

    expect(getInput().placeholder).toBe("https://example.com/api/{id}");
  });
});
