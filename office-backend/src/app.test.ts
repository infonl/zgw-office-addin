/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";

const mockExchange = vi.hoisted(() => vi.fn());
vi.mock("./service/oboService", () => ({ exchangeBootstrapTokenForGraphToken: mockExchange }));

describe("app", () => {
  let fastify: FastifyInstance;

  beforeAll(async () => {
    // app.ts starts listening when imported; port 0 picks a free port
    vi.stubEnv("PORT", "0");
    vi.resetModules();
    ({ fastify } = await import("./app"));
    await fastify.ready();
  });

  afterAll(async () => {
    await fastify.close();
    vi.unstubAllEnvs();
  });

  it("answers the Kubernetes probes on /health without authentication", async () => {
    const response = await fastify.inject({ method: "GET", url: "/health" });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: "ok" });
    expect(response.headers["cache-control"]).toContain("no-store");
  });

  describe("POST /auth/obo", () => {
    beforeEach(() => {
      mockExchange.mockReset();
    });

    it("returns the Graph token for a bootstrap token", async () => {
      mockExchange.mockResolvedValue("graph-token");

      const response = await fastify.inject({
        method: "POST",
        url: "/auth/obo",
        payload: { token: "bootstrap-token" },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ access_token: "graph-token" });
      expect(mockExchange).toHaveBeenCalledExactlyOnceWith("bootstrap-token");
    });

    it.each([
      { description: "no body", payload: undefined },
      { description: "no token", payload: {} },
      { description: "an empty token", payload: { token: "" } },
    ])("returns 400 for a request with $description", async ({ payload }) => {
      const response = await fastify.inject({ method: "POST", url: "/auth/obo", payload });

      expect(response.statusCode).toBe(400);
      expect(response.body).toBe("Missing bootstrap token");
      expect(mockExchange).not.toHaveBeenCalled();
    });

    it("returns 500 when the exchange fails", async () => {
      mockExchange.mockRejectedValue(new Error("exchange failed"));

      const response = await fastify.inject({
        method: "POST",
        url: "/auth/obo",
        payload: { token: "bootstrap-token" },
      });

      expect(response.statusCode).toBe(500);
      expect(response.body).toBe("exchange failed");
    });
  });
});
