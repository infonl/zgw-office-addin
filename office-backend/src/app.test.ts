/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { FastifyInstance } from "fastify";

describe("app", () => {
  let fastify: FastifyInstance;

  beforeAll(async () => {
    // app.ts starts listening when imported; port 0 picks a free port
    vi.stubEnv("PORT", "0");
    vi.stubEnv("MSAL_SECRET", "test-msal-secret");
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
});
