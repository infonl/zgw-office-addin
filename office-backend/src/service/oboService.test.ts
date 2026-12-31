/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import { inspect } from "util";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockAcquireToken, mockClientConstructor } = vi.hoisted(() => ({
  mockAcquireToken: vi.fn(),
  mockClientConstructor: vi.fn(),
}));

vi.mock("@azure/msal-node", () => ({
  ConfidentialClientApplication: class {
    acquireTokenOnBehalfOf = mockAcquireToken;

    constructor(config: unknown) {
      mockClientConstructor(config);
    }
  },
}));

const clientSecret = "test-msal-secret";

describe("oboService", () => {
  let exchangeBootstrapTokenForGraphToken: (bootstrapToken: string) => Promise<string>;
  const logged: unknown[][] = [];

  beforeEach(async () => {
    vi.clearAllMocks();
    logged.length = 0;
    for (const method of ["debug", "log", "warn", "error"] as const) {
      vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
        logged.push(args);
      });
    }

    // The MSAL client is created from the environment when the module is imported
    vi.stubEnv("MSAL_SECRET", clientSecret);
    vi.resetModules();
    ({ exchangeBootstrapTokenForGraphToken } = await import("./oboService"));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("configures the MSAL client from the environment", () => {
    expect(mockClientConstructor).toHaveBeenCalledExactlyOnceWith({
      auth: {
        clientId: process.env.MSAL_CLIENT_ID,
        authority: process.env.MSAL_AUTHORITY,
        clientSecret,
      },
    });
  });

  it("exchanges the bootstrap token for a Graph token", async () => {
    mockAcquireToken.mockResolvedValue({ accessToken: "graph-token" });

    await expect(exchangeBootstrapTokenForGraphToken("bootstrap-token")).resolves.toBe(
      "graph-token",
    );
    expect(mockAcquireToken).toHaveBeenCalledExactlyOnceWith({
      oboAssertion: "bootstrap-token",
      scopes: ["https://graph.microsoft.com/.default"],
    });
  });

  it.each([
    { description: "no response", response: null },
    { description: "a response without an access token", response: { accessToken: "" } },
  ])("rejects when MSAL returns $description", async ({ response }) => {
    mockAcquireToken.mockResolvedValue(response);

    await expect(exchangeBootstrapTokenForGraphToken("bootstrap-token")).rejects.toThrow(
      "No accessToken returned by MSAL OBO",
    );
  });

  it.each([
    { description: "an Error", reason: new Error("invalid_grant") },
    { description: "another value", reason: "invalid_grant" },
  ])("rejects with the reason when MSAL rejects with $description", async ({ reason }) => {
    mockAcquireToken.mockRejectedValue(reason);

    await expect(exchangeBootstrapTokenForGraphToken("bootstrap-token")).rejects.toThrow(
      "MSAL OBO acquisition failed: invalid_grant",
    );
  });

  it("does not log the client secret or the tokens", async () => {
    mockAcquireToken.mockResolvedValueOnce({ accessToken: "graph-token" });
    await exchangeBootstrapTokenForGraphToken("bootstrap-token");
    mockAcquireToken.mockRejectedValueOnce(new Error("invalid_grant"));
    await expect(exchangeBootstrapTokenForGraphToken("bootstrap-token")).rejects.toThrow();

    const output = inspect(logged, { depth: null });
    expect(output).toContain("invalid_grant");
    expect(output).not.toContain(clientSecret);
    expect(output).not.toContain("graph-token");
    expect(output).not.toContain("bootstrap-token");
  });
});
