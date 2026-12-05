/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import * as fs from "fs";
import * as path from "path";

/**
 * Returns a JS string injected via page.addInitScript() before the page loads.
 * Playwright runs addInitScript in every frame including iframes, so the mock
 * is in place in the taskpane iframe before its scripts execute.
 *
 * Simulates a Word host. The PDF fixture is embedded as a Uint8Array so that
 * Office.context.document.getFileAsync returns real PDF bytes — matching what
 * the Word path in useAddDocumentToZaak sends to the backend.
 */
export interface OfficeMockOptions {
  /** Override the filename returned by getFilePropertiesAsync. Defaults to "test-document.pdf". */
  fileName?: string;
  /** Extra bytes appended to the PDF, to test uploads larger than the fixture. Defaults to 0. */
  paddingBytes?: number;
}

export function officeMockScript(jwt: string, options: OfficeMockOptions = {}): string {
  const pdfPath = path.join(__dirname, "test-document.pdf");
  const pdfBytes = Array.from(fs.readFileSync(pdfPath));
  const fileName = options.fileName ?? "test-document.pdf";

  return `
    (function () {
      const pdfFixture = new Uint8Array(${JSON.stringify(pdfBytes)});
      const pdfBytes = new Uint8Array(pdfFixture.length + ${options.paddingBytes ?? 0});
      pdfBytes.set(pdfFixture);

      window.Office = {
        onReady: function (cb) {
          if (typeof cb === "function") cb({ host: "Word", platform: null });
          return Promise.resolve();
        },

        auth: {
          getAccessToken: function () {
            return Promise.resolve(${JSON.stringify(jwt)});
          },
        },

        context: {
          host: "Word",
          platform: null,
          diagnostics: { correlationId: "e2e-correlation-id" },
          document: {
            getFileAsync: function (_fileType, cb) {
              cb({
                status: "succeeded",
                value: {
                  sliceCount: 1,
                  getSliceAsync: function (index, sliceCb) {
                    sliceCb({
                      status: "succeeded",
                      value: { data: pdfBytes, index: index },
                    });
                  },
                  closeAsync: function (closeCb) {
                    if (closeCb) closeCb({ status: "succeeded" });
                  },
                },
              });
            },
            getFilePropertiesAsync: function (cb) {
              cb({
                status: "succeeded",
                value: { url: "https://localhost/" + ${JSON.stringify(fileName)} },
              });
            },
          },
        },

        HostType: { Word: "Word", Excel: "Excel", Outlook: "Outlook" },
        PlatformType: { OfficeOnline: "OfficeOnline" },
        FileType: { Compressed: "compressed" },
        AsyncResultStatus: { Succeeded: "succeeded", Failed: "failed" },
      };
    })();
  `;
}

/**
 * Returns a JS string injected via page.addInitScript() before the page loads.
 * Simulates an Outlook host with a mailbox item and attachments.
 */
export interface OutlookMockOptions {
  /** Subject of the mocked email. Defaults to "Test e-mail onderwerp". */
  subject?: string;
  /** EWS item ID for the email. Defaults to a fake ID. */
  itemId?: string;
  /** Non-inline file attachments on the email. Defaults to one PDF attachment. */
  attachments?: Array<{
    id: string;
    name: string;
    contentType: string;
    size: number;
  }>;
}

export function outlookMockScript(jwt: string, options: OutlookMockOptions = {}): string {
  const subject = options.subject ?? "Test e-mail onderwerp";
  const itemId = options.itemId ?? "AAMkAGVmZTM3fake-ews-item-id";
  const attachments = (
    options.attachments ?? [
      { id: "attachment-1-id", name: "bijlage.pdf", contentType: "application/pdf", size: 12345 },
    ]
  ).map((a) => ({ ...a, isInline: false, contentId: "", attachmentType: "file" }));

  return `
    (function () {
      window.Office = {
        onReady: function (cb) {
          if (typeof cb === "function") cb({ host: "Outlook", platform: null });
          return Promise.resolve();
        },

        auth: {
          getAccessToken: function () {
            return Promise.resolve(${JSON.stringify(jwt)});
          },
        },

        context: {
          host: "Outlook",
          platform: null,
          diagnostics: { correlationId: "e2e-correlation-id" },
          mailbox: {
            item: {
              itemId: ${JSON.stringify(itemId)},
              subject: ${JSON.stringify(subject)},
              attachments: ${JSON.stringify(attachments)},
            },
          },
        },

        HostType: { Word: "Word", Excel: "Excel", Outlook: "Outlook" },
        PlatformType: { OfficeOnline: "OfficeOnline" },
        FileType: { Compressed: "compressed" },
        AsyncResultStatus: { Succeeded: "succeeded", Failed: "failed" },
        MailboxEnums: {
          AttachmentType: { Item: "item", File: "file", Cloud: "cloud" },
        },
      };
    })();
  `;
}
