import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import EditorialSlateImport from "../../src/components/admin/EditorialSlateImport";

test("previews the December schedule before submitting the import", async () => {
  const result = {
    success: true,
    created: 1,
    skippedSlugs: ["already-imported"],
    items: [{ slug: "future-article", status: "scheduled", publishDate: "2026-12-11T06:00:00.000Z" }],
  };
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => result });
  const refresh = vi.fn();
  vi.stubGlobal("fetch", request);
  render(<EditorialSlateImport onImport={refresh} />);

  await userEvent.click(screen.getByText("December article import"));
  expect(request).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Preview nine articles" }));
  expect(await screen.findByText(/future-article · scheduled/)).toHaveTextContent("10:00");
  expect(screen.getByText(/already-imported · already exists/)).toBeInTheDocument();
  expect(refresh).not.toHaveBeenCalled();
  expect(request).toHaveBeenNthCalledWith(1, "/api/admin/content?action=seed-editorial-slate&dryRun=1", { method: "POST" });

  await userEvent.click(screen.getByRole("button", { name: "Import 1 article" }));
  expect(await screen.findByRole("status")).toHaveTextContent("1 imported");
  expect(request).toHaveBeenNthCalledWith(2, "/api/admin/content?action=seed-editorial-slate", { method: "POST" });
  expect(refresh).toHaveBeenCalledOnce();
});
