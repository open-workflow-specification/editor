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

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toPng } from "html-to-image";
import type { ReactFlowInstance } from "@xyflow/react";
import { exportDiagramAsPng } from "../../src/lib/exportPng";

vi.mock("html-to-image", () => ({
  toPng: vi.fn().mockResolvedValue("data:image/png;base64,mock"),
}));

function makeViewport(renderedNodes: number): HTMLElement {
  const viewport = document.createElement("div");
  viewport.className = "react-flow__viewport";
  for (let i = 0; i < renderedNodes; i++) {
    const node = document.createElement("div");
    node.className = "react-flow__node";
    viewport.appendChild(node);
  }
  document.body.appendChild(viewport);
  return viewport;
}

function makeInstance(nodeCount: number): ReactFlowInstance {
  return {
    getNodes: vi
      .fn()
      .mockReturnValue(Array.from({ length: nodeCount }, (_, i) => ({ id: `${i}` }))),
    getNodesBounds: vi.fn().mockReturnValue({ x: 0, y: 0, width: 100, height: 100 }),
  } as unknown as ReactFlowInstance;
}

/** The `filter` option the export passed to html-to-image. */
type Filter = NonNullable<NonNullable<Parameters<typeof toPng>[1]>["filter"]>;

function exportFilter(): Filter {
  const options = vi.mocked(toPng).mock.calls.at(-1)?.[1];
  if (!options?.filter) throw new Error("toPng was not called with a filter");
  return options.filter;
}

describe("exportDiagramAsPng edge cases", () => {
  let frames: number;

  beforeEach(() => {
    vi.clearAllMocks();
    frames = 0;
    // Run animation frames synchronously and count them
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      frames++;
      cb(0);
      return frames;
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    // Unstub first: one test removes `document`
    vi.unstubAllGlobals();
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("waits frames until every node is rendered", async () => {
    const viewport = makeViewport(1);
    let pending = 2;
    vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
      frames++;
      // The missing node renders on the second frame
      if (--pending === 0)
        viewport.appendChild(
          Object.assign(document.createElement("div"), { className: "react-flow__node" }),
        );
      cb(0);
      return frames;
    });

    await exportDiagramAsPng(makeInstance(2), "d.png");

    expect(frames).toBe(2);
    expect(toPng).toHaveBeenCalledOnce();
  });

  it("gives up waiting after a bounded number of frames and exports anyway", async () => {
    makeViewport(0);

    await exportDiagramAsPng(makeInstance(1), "d.png");

    expect(frames).toBe(120);
    expect(toPng).toHaveBeenCalledOnce();
  });

  it("looks for the viewport inside the given container only", async () => {
    makeViewport(1);
    const container = document.createElement("div");

    await expect(exportDiagramAsPng(makeInstance(1), "d.png", container)).rejects.toThrow(
      "React Flow viewport element not found",
    );
  });

  it("throws when the document API is not available", async () => {
    vi.stubGlobal("document", undefined);

    await expect(exportDiagramAsPng(makeInstance(1), "d.png")).rejects.toThrow(
      "Document API is not available in this environment",
    );
  });

  it("uses the canvas background colour from the viewport", async () => {
    const viewport = makeViewport(1);
    viewport.style.setProperty("--dec-canvas-bg", " #123456 ");

    await exportDiagramAsPng(makeInstance(1), "d.png");

    expect(vi.mocked(toPng).mock.calls[0]?.[1]).toMatchObject({ backgroundColor: "#123456" });
  });

  describe("stylesheet filter", () => {
    const link = (href: string, rel = "stylesheet") =>
      Object.assign(document.createElement("link"), { href, rel });

    beforeEach(async () => {
      makeViewport(1);
      await exportDiagramAsPng(makeInstance(1), "d.png");
    });

    it("keeps same-origin stylesheets", () => {
      expect(exportFilter()(link(`${location.origin}/styles.css`))).toBe(true);
      expect(exportFilter()(link("/relative.css"))).toBe(true);
    });

    it("drops cross-origin stylesheets, which html-to-image cannot read", () => {
      expect(exportFilter()(link("https://fonts.example.com/font.css"))).toBe(false);
    });

    it("keeps other links and elements", () => {
      expect(exportFilter()(link("https://example.com/icon.png", "icon"))).toBe(true);
      expect(exportFilter()(document.createElement("div"))).toBe(true);
    });
  });
});
