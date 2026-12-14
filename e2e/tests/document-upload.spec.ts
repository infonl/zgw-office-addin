/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import { FrameLocator } from "@playwright/test";
import { test, expect } from "../fixtures/test-fixture";

async function findZaak(taskpane: FrameLocator) {
  await taskpane.getByLabel("Zaaknummer").fill("ZAAK-2026-0000000001");
  await taskpane.getByRole("button", { name: "Zaak zoeken" }).click();
  await expect(taskpane.getByText("Gevonden zaak")).toBeVisible({
    timeout: 15_000,
  });
}

test.describe("document-upload", () => {
  test("upload PDF to zaak shows success confirmation", async ({ taskpane }) => {
    await findZaak(taskpane);

    // The upload form should be visible after finding a zaak
    await expect(taskpane.getByText("Documentgegevens", { exact: true })).toBeVisible();
    // The document upload button will be disabled to start with
    await taskpane.getByRole("button", { name: "Document koppelen" }).isDisabled();

    // Fill mandatory fields. Auteur is auto-populated from the JWT name claim.
    await taskpane.getByLabel("Informatieobjecttype").selectOption({ index: 1 });
    await taskpane.getByLabel("Status").selectOption("definitief");

    // creatiedatum has a default (today) but set it explicitly for determinism
    const today = new Date().toISOString().split("T")[0];
    await taskpane.getByLabel("Creatiedatum").fill(today);

    await taskpane.getByRole("button", { name: "Document koppelen" }).click();

    await expect(taskpane.getByText("Document gekoppeld", { exact: true })).toBeVisible({
      timeout: 20_000,
    });
  });

  test("upload document over 1 MiB to zaak shows success confirmation", async ({
    openWithMock,
  }) => {
    // 1.5 MiB becomes ~2.1 MB base64 in the JSON body: above the 1 MiB defaults of nginx and Fastify,
    // but below the 2.5 MB request limit that Open Zaak 1.31 (Django's DATA_UPLOAD_MAX_MEMORY_SIZE) enforces
    const taskpane = await openWithMock({ paddingBytes: 1.5 * 1024 * 1024 });

    await findZaak(taskpane);
    await expect(taskpane.getByText("Documentgegevens", { exact: true })).toBeVisible();

    await taskpane.getByLabel("Informatieobjecttype").selectOption({ index: 1 });
    await taskpane.getByLabel("Status").selectOption("definitief");
    const today = new Date().toISOString().split("T")[0];
    await taskpane.getByLabel("Creatiedatum").fill(today);

    await taskpane.getByRole("button", { name: "Document koppelen" }).click();

    await expect(taskpane.getByText("Document gekoppeld", { exact: true })).toBeVisible({
      timeout: 30_000,
    });
  });

  test("unsupported file type shows FileNotSupported error", async ({ openWithMock }) => {
    const taskpane = await openWithMock({ fileName: "test-document.xyz" });

    await findZaak(taskpane);
    await expect(taskpane.getByText("Documentgegevens", { exact: true })).toBeVisible();
    await taskpane.getByRole("button", { name: "Document koppelen" }).isDisabled();

    await taskpane.getByLabel("Informatieobjecttype").selectOption({ index: 1 });
    await taskpane.getByLabel("Status").selectOption("definitief");

    const today = new Date().toISOString().split("T")[0];
    await taskpane.getByLabel("Creatiedatum").fill(today);

    await taskpane.getByRole("button", { name: "Document koppelen" }).click();

    // Backend returns 400 / FileNotSupported — the UI should show its message in a toast.
    // Match the whole text: Fluent's aria-live region repeats the toast text inside a longer string,
    // so a partial match can find two elements and fail in strict mode.
    await expect(
      taskpane.getByText("Bestand wordt niet ondersteund: test-document.xyz", { exact: true }),
    ).toBeVisible({ timeout: 15_000 });
  });

  test("upload button is unavailable without first finding a zaak", async ({ taskpane }) => {
    // Without searching, the upload form should not be shown at all
    await expect(taskpane.getByText("Documentgegevens", { exact: true })).not.toBeVisible({
      timeout: 3_000,
    });
    await expect(taskpane.getByRole("button", { name: "Document koppelen" })).not.toBeVisible({
      timeout: 3_000,
    });
  });
});
