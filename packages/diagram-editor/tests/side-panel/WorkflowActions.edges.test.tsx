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

import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { WorkflowActions } from "../../src/side-panel/WorkflowActions";
import { parseWorkflow } from "../../src/core/workflowSdk";
import { renderWithProviders } from "../test-utils/render-helpers";
import { WORKFLOW_WITH_METADATA_JSON } from "../fixtures/workflows";
import { en } from "../../src/i18n/locales/en";
import * as clipboard from "../../src/lib/clipboard";
import * as core from "../../src/core";
import * as download from "../../src/lib/download";
import * as exportPng from "../../src/lib/exportPng";

const { model } = parseWorkflow(WORKFLOW_WITH_METADATA_JSON);

const renderActions = () => renderWithProviders(<WorkflowActions model={model!} />, { model });

/** Clicks and lets the handler's promise and the status timer settle. */
async function clickAndFlush(name: string | RegExp) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
  await act(async () => {
    vi.advanceTimersByTime(0);
  });
}

const status = () => screen.getByRole("status");

describe("WorkflowActions timers and failures", () => {
  let consoleError: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(core, "exportToMermaid").mockReturnValue("graph");
    consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("copy", () => {
    it("shows Copied! for two seconds, then restores the copy label", async () => {
      vi.spyOn(clipboard, "copyToClipboard").mockResolvedValue(undefined);
      renderActions();

      await clickAndFlush(en["sidebar.exportMermaid.copy"]);
      expect(
        screen.getByRole("button", { name: en["sidebar.exportMermaid.copied"] }),
      ).toBeVisible();
      expect(status()).toHaveTextContent(en["sidebar.exportMermaid.copied"]);

      act(() => vi.advanceTimersByTime(1999));
      expect(
        screen.getByRole("button", { name: en["sidebar.exportMermaid.copied"] }),
      ).toBeVisible();

      act(() => vi.advanceTimersByTime(1));
      expect(screen.getByRole("button", { name: en["sidebar.exportMermaid.copy"] })).toBeVisible();
    });

    it("restarts the two seconds when copied again", async () => {
      vi.spyOn(clipboard, "copyToClipboard").mockResolvedValue(undefined);
      renderActions();

      await clickAndFlush(en["sidebar.exportMermaid.copy"]);
      act(() => vi.advanceTimersByTime(1500));
      await clickAndFlush(en["sidebar.exportMermaid.copied"]);
      act(() => vi.advanceTimersByTime(1500));

      expect(
        screen.getByRole("button", { name: en["sidebar.exportMermaid.copied"] }),
      ).toBeVisible();
    });

    it("reports a non-Error failure without a message", async () => {
      vi.spyOn(clipboard, "copyToClipboard").mockRejectedValue("denied");
      renderActions();

      await clickAndFlush(en["sidebar.exportMermaid.copy"]);

      expect(status()).toHaveTextContent(en["sidebar.exportMermaid.copyFailed"]);
      expect(consoleError).toHaveBeenCalledWith("Failed to copy Mermaid code:", undefined);
    });
  });

  describe("Mermaid download", () => {
    it("shows Downloading for two seconds, also when downloaded again in between", async () => {
      const downloadSpy = vi.spyOn(download, "downloadFile").mockImplementation(() => {});
      renderActions();

      await clickAndFlush(en["sidebar.exportMermaid.download"]);
      expect(status()).toHaveTextContent(en["sidebar.exportMermaid.downloaded"]);
      act(() => vi.advanceTimersByTime(1500));

      // The label reads Downloading now; both buttons are named so, pick the Mermaid one
      await act(async () => {
        fireEvent.click(
          screen.getAllByRole("button", { name: en["sidebar.export.downloading"] })[0]!,
        );
      });
      act(() => vi.advanceTimersByTime(1500));
      expect(downloadSpy).toHaveBeenCalledTimes(2);
      expect(
        screen.queryByRole("button", { name: en["sidebar.exportMermaid.download"] }),
      ).toBeNull();

      act(() => vi.advanceTimersByTime(500));
      expect(
        screen.getByRole("button", { name: en["sidebar.exportMermaid.download"] }),
      ).toBeVisible();
    });

    it("reports a non-Error failure without a message", async () => {
      vi.spyOn(download, "downloadFile").mockImplementation(() => {
        throw "disk full";
      });
      renderActions();

      await clickAndFlush(en["sidebar.exportMermaid.download"]);

      expect(status()).toHaveTextContent(en["sidebar.exportMermaid.downloadFailed"]);
      expect(consoleError).toHaveBeenCalledWith("Failed to download Mermaid file:", undefined);
    });
  });

  describe("PNG export", () => {
    it("shows Downloading for two seconds, also when exported again in between", async () => {
      const exportSpy = vi.spyOn(exportPng, "exportDiagramAsPng").mockResolvedValue(undefined);
      renderActions();

      await clickAndFlush(en["sidebar.exportPng.download"]);
      expect(status()).toHaveTextContent(en["sidebar.exportPng.downloaded"]);
      act(() => vi.advanceTimersByTime(1500));

      await clickAndFlush(en["sidebar.export.downloading"]);
      act(() => vi.advanceTimersByTime(1500));
      expect(exportSpy).toHaveBeenCalledTimes(2);
      expect(screen.queryByRole("button", { name: en["sidebar.exportPng.download"] })).toBeNull();

      act(() => vi.advanceTimersByTime(500));
      expect(screen.getByRole("button", { name: en["sidebar.exportPng.download"] })).toBeVisible();
    });

    it("reports a non-Error failure without a message", async () => {
      vi.spyOn(exportPng, "exportDiagramAsPng").mockRejectedValue("no canvas");
      renderActions();

      await clickAndFlush(en["sidebar.exportPng.download"]);

      expect(status()).toHaveTextContent(en["sidebar.exportPng.downloadFailed"]);
      expect(consoleError).toHaveBeenCalledWith("Failed to export diagram as PNG:", undefined);
    });
  });

  describe("status announcements", () => {
    it("announces only the last result when two actions finish before the status updates", async () => {
      vi.spyOn(clipboard, "copyToClipboard").mockResolvedValue(undefined);
      vi.spyOn(download, "downloadFile").mockImplementation(() => {});
      renderActions();

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: en["sidebar.exportMermaid.copy"] }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: en["sidebar.exportMermaid.download"] }));
      });
      act(() => vi.advanceTimersByTime(0));

      expect(status()).toHaveTextContent(en["sidebar.exportMermaid.downloaded"]);
    });

    it("clears its pending timers on unmount", async () => {
      vi.spyOn(clipboard, "copyToClipboard").mockResolvedValue(undefined);
      vi.spyOn(download, "downloadFile").mockImplementation(() => {});
      const { unmount } = renderActions();

      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: en["sidebar.exportMermaid.copy"] }));
      });
      await act(async () => {
        fireEvent.click(screen.getByRole("button", { name: en["sidebar.exportMermaid.download"] }));
      });
      // Copy, download and status timers are all pending
      expect(vi.getTimerCount()).toBe(3);

      unmount();

      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
