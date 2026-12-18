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
import { useState, type CSSProperties, type ReactNode } from "react";
import { act, render, renderHook, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  SidebarProvider,
  Sidebar,
  SidebarHeader,
  SidebarContent,
  SidebarFooter,
  SidebarTrigger,
  useSidebar,
} from "../../../src/components/ui/sidebar";

function findSidebar(container: HTMLElement): HTMLElement {
  const el = container.querySelector<HTMLElement>("[data-slot='sidebar']");
  if (!el) throw new Error("sidebar not rendered");
  return el;
}

function triggerButton(): HTMLElement {
  return screen.getByRole("button", { name: "Toggle Sidebar" });
}

describe("useSidebar", () => {
  it("throws outside a SidebarProvider", () => {
    // React logs the thrown render error; silence it for this test.
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => renderHook(() => useSidebar())).toThrow(
      "useSidebar must be used within a SidebarProvider.",
    );
    spy.mockRestore();
  });

  it("exposes open/state and updates them through setOpen and toggleSidebar", () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SidebarProvider defaultOpen={false}>{children}</SidebarProvider>
    );
    const { result } = renderHook(() => useSidebar(), { wrapper });
    expect(result.current).toMatchObject({ open: false, state: "collapsed" });

    act(() => result.current.setOpen(true));
    expect(result.current).toMatchObject({ open: true, state: "expanded" });

    act(() => result.current.toggleSidebar());
    expect(result.current).toMatchObject({ open: false, state: "collapsed" });
  });

  it("defaults to open when defaultOpen is omitted", () => {
    const wrapper = ({ children }: { children: ReactNode }) => (
      <SidebarProvider>{children}</SidebarProvider>
    );
    const { result } = renderHook(() => useSidebar(), { wrapper });
    expect(result.current.open).toBe(true);
  });
});

describe("SidebarProvider", () => {
  it("toggles back and forth when uncontrolled", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <SidebarProvider>
        <SidebarTrigger />
        <Sidebar />
      </SidebarProvider>,
    );
    const sidebar = findSidebar(container);
    expect(sidebar).toHaveAttribute("data-state", "expanded");

    await user.click(triggerButton());
    expect(sidebar).toHaveAttribute("data-state", "collapsed");

    await user.click(triggerButton());
    expect(sidebar).toHaveAttribute("data-state", "expanded");
  });

  it("follows the open prop, not internal state, when controlled", async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { container, rerender } = render(
      <SidebarProvider open={false} onOpenChange={onOpenChange}>
        <SidebarTrigger />
        <Sidebar />
      </SidebarProvider>,
    );
    const sidebar = findSidebar(container);

    await user.click(triggerButton());
    expect(onOpenChange).toHaveBeenLastCalledWith(true);
    // Parent hasn't updated the prop, so it stays collapsed.
    expect(sidebar).toHaveAttribute("data-state", "collapsed");

    rerender(
      <SidebarProvider open={true} onOpenChange={onOpenChange}>
        <SidebarTrigger />
        <Sidebar />
      </SidebarProvider>,
    );
    expect(sidebar).toHaveAttribute("data-state", "expanded");

    // Toggle computes from the controlled value.
    await user.click(triggerButton());
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("ignores defaultOpen when open is provided", () => {
    const { container } = render(
      <SidebarProvider open={true} defaultOpen={false}>
        <Sidebar />
      </SidebarProvider>,
    );
    expect(findSidebar(container)).toHaveAttribute("data-state", "expanded");
  });

  it("round-trips through a parent that owns the state", async () => {
    const user = userEvent.setup();
    function Host() {
      const [open, setOpen] = useState(false);
      return (
        <SidebarProvider open={open} onOpenChange={setOpen}>
          <SidebarTrigger />
          <Sidebar />
        </SidebarProvider>
      );
    }
    const { container } = render(<Host />);
    const sidebar = findSidebar(container);

    await user.click(triggerButton());
    expect(sidebar).toHaveAttribute("data-state", "expanded");
    await user.click(triggerButton());
    expect(sidebar).toHaveAttribute("data-state", "collapsed");
  });

  it("sets width CSS variables and merges caller style, className and props", () => {
    const { container } = render(
      <SidebarProvider
        className="custom-wrapper"
        style={{ "--sidebar-width": "10rem", color: "red" } as CSSProperties}
        data-testid="wrapper"
      >
        <span>child</span>
      </SidebarProvider>,
    );
    const wrapper = screen.getByTestId("wrapper");
    expect(wrapper).toBe(container.querySelector("[data-slot='sidebar-wrapper']"));
    expect(wrapper).toHaveClass("custom-wrapper");
    // Caller style wins over the default width.
    expect(wrapper.style.getPropertyValue("--sidebar-width")).toBe("10rem");
    expect(wrapper.style.getPropertyValue("--sidebar-width-icon")).toBe("3rem");
    expect(wrapper.style.color).toBe("red");
    expect(screen.getByText("child")).toBeInTheDocument();
  });

  it("uses the editor's default sidebar width", () => {
    const { container } = render(<SidebarProvider />);
    const wrapper = container.querySelector<HTMLElement>("[data-slot='sidebar-wrapper']");
    expect(wrapper?.style.getPropertyValue("--sidebar-width")).toBe("22.5rem");
  });
});

describe("Sidebar", () => {
  it("defaults to left side, sidebar variant and offcanvas collapsing", () => {
    const { container } = render(
      <SidebarProvider defaultOpen={false}>
        <Sidebar />
      </SidebarProvider>,
    );
    const sidebar = findSidebar(container);
    expect(sidebar).toHaveAttribute("data-side", "left");
    expect(sidebar).toHaveAttribute("data-variant", "sidebar");
    expect(sidebar).toHaveAttribute("data-collapsible", "offcanvas");
    expect(sidebar).toHaveClass("dec:w-0");
    expect(container.querySelector("[data-slot='sidebar-inner']")).toHaveClass("dec:border-r");
  });

  it("renders the right side as the side panel does, with props passed through", () => {
    const { container } = render(
      <SidebarProvider>
        <Sidebar side="right" role="complementary" aria-label="Panel" className="extra">
          <SidebarContent>Body</SidebarContent>
        </Sidebar>
      </SidebarProvider>,
    );
    const sidebar = screen.getByRole("complementary", { name: "Panel" });
    expect(sidebar).toBe(findSidebar(container));
    expect(sidebar).toHaveAttribute("data-side", "right");
    expect(sidebar).toHaveClass("extra", "dec:w-(--sidebar-width)");
    // Expanded sidebars expose no collapsible mode.
    expect(sidebar).toHaveAttribute("data-collapsible", "");
    const inner = container.querySelector("[data-slot='sidebar-inner']");
    expect(inner).toHaveClass("dec:border-l");
    expect(inner).toContainElement(screen.getByText("Body"));
  });

  it("reports the icon collapsible mode only when collapsed", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <SidebarProvider defaultOpen={false}>
        <SidebarTrigger />
        <Sidebar collapsible="icon" variant="floating" />
      </SidebarProvider>,
    );
    const sidebar = findSidebar(container);
    expect(sidebar).toHaveAttribute("data-collapsible", "icon");
    expect(sidebar).toHaveAttribute("data-variant", "floating");

    await user.click(triggerButton());
    expect(sidebar).toHaveAttribute("data-collapsible", "");
  });

  it("renders a plain container with children when collapsible is none", () => {
    const { container } = render(
      <SidebarProvider defaultOpen={false}>
        <Sidebar collapsible="none" className="fixed-side" aria-label="Fixed">
          <SidebarContent>Always here</SidebarContent>
        </Sidebar>
      </SidebarProvider>,
    );
    const sidebar = findSidebar(container);
    expect(sidebar).toHaveClass("fixed-side");
    expect(sidebar).toHaveAttribute("aria-label", "Fixed");
    expect(sidebar).not.toHaveAttribute("data-collapsible");
    expect(container.querySelector("[data-slot='sidebar-inner']")).toBeNull();
    expect(screen.getByText("Always here")).toBeInTheDocument();
  });
});

describe("Sidebar sections", () => {
  it("renders header, content and footer with slots and passed props", () => {
    render(
      <SidebarProvider>
        <Sidebar>
          <SidebarHeader className="h">Head</SidebarHeader>
          <SidebarContent className="c" data-testid="content">
            Body
          </SidebarContent>
          <SidebarFooter className="f" aria-label="Export actions">
            Foot
          </SidebarFooter>
        </Sidebar>
      </SidebarProvider>,
    );
    const header = screen.getByText("Head");
    expect(header).toHaveAttribute("data-slot", "sidebar-header");
    expect(header).toHaveClass("h");

    const content = screen.getByTestId("content");
    expect(content).toHaveAttribute("data-slot", "sidebar-content");
    expect(content).toHaveClass("c");

    const footer = screen.getByLabelText("Export actions");
    expect(footer).toHaveAttribute("data-slot", "sidebar-footer");
    expect(footer).toHaveClass("f");
    expect(footer).toHaveTextContent("Foot");
  });

  it("renders a footer outside Sidebar without needing the provider", () => {
    // EditFormFooter renders SidebarFooter on its own.
    render(<SidebarFooter>Standalone</SidebarFooter>);
    expect(screen.getByText("Standalone")).toHaveAttribute("data-sidebar", "footer");
  });
});

describe("SidebarTrigger", () => {
  it("calls the caller's onClick and then toggles", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    const { container } = render(
      <SidebarProvider defaultOpen={false}>
        <SidebarTrigger onClick={onClick} />
        <Sidebar />
      </SidebarProvider>,
    );
    await user.click(triggerButton());
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(findSidebar(container)).toHaveAttribute("data-state", "expanded");
  });

  it("does not toggle when the caller's onClick prevents default", async () => {
    // SidePanelTrigger relies on this to keep the panel open on a dirty draft.
    const user = userEvent.setup();
    const { container } = render(
      <SidebarProvider defaultOpen={true}>
        <SidebarTrigger onClick={(e) => e.preventDefault()} />
        <Sidebar />
      </SidebarProvider>,
    );
    await user.click(triggerButton());
    expect(findSidebar(container)).toHaveAttribute("data-state", "expanded");
  });

  it("lets a preventing onClick drive the state itself through useSidebar", async () => {
    const user = userEvent.setup();
    function CustomTrigger() {
      const { open, setOpen } = useSidebar();
      return (
        <SidebarTrigger
          onClick={(e) => {
            e.preventDefault();
            setOpen(!open);
          }}
        />
      );
    }
    const { container } = render(
      <SidebarProvider defaultOpen={false}>
        <CustomTrigger />
        <Sidebar />
      </SidebarProvider>,
    );
    await user.click(triggerButton());
    expect(findSidebar(container)).toHaveAttribute("data-state", "expanded");
  });

  it("is keyboard operable and forwards button props", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <SidebarProvider defaultOpen={false}>
        <SidebarTrigger className="t" data-testid="trigger" />
        <Sidebar />
      </SidebarProvider>,
    );
    const button = screen.getByTestId("trigger");
    expect(button).toBe(triggerButton());
    expect(button).toHaveAttribute("data-slot", "sidebar-trigger");
    expect(button).toHaveClass("t");

    button.focus();
    await user.keyboard("{Enter}");
    expect(findSidebar(container)).toHaveAttribute("data-state", "expanded");
    await user.keyboard(" ");
    expect(findSidebar(container)).toHaveAttribute("data-state", "collapsed");
  });

  it("throws when rendered outside a provider", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<SidebarTrigger />)).toThrow(/within a SidebarProvider/);
    spy.mockRestore();
  });
});
