/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import { describe, it, expect } from "vitest";
import Fastify from "fastify";
import { toBytes } from "./byteSize";

const MiB = 1024 * 1024;

describe("toBytes", () => {
  it("parses nginx sizes with 1024-based suffixes", () => {
    expect(toBytes("512")).toBe(512);
    expect(toBytes("8k")).toBe(8 * 1024);
    expect(toBytes("8K")).toBe(8 * 1024);
    expect(toBytes("80m")).toBe(80 * MiB);
    expect(toBytes("80M")).toBe(80 * MiB);
    expect(toBytes("1G")).toBe(1024 * MiB);
    expect(toBytes(" 20M ")).toBe(20 * MiB);
  });

  it("treats 0 as unlimited, like nginx", () => {
    expect(toBytes("0")).toBe(Number.MAX_SAFE_INTEGER);
  });

  it("rejects values nginx does not accept", () => {
    for (const value of ["", "M", "80MB", "1.5M", "-1M", "80 M", "abc"]) {
      expect(() => toBytes(value), value).toThrow();
    }
  });

  it("lets Fastify accept bodies over its 1 MiB default up to the configured size", async () => {
    const app = Fastify({ bodyLimit: toBytes("3M") });
    app.post("/upload", async (req) => ({
      length: (req.body as { inhoud: string }).inhoud.length,
    }));

    const body = (size: number) => JSON.stringify({ inhoud: "a".repeat(size) });

    const accepted = await app.inject({
      method: "POST",
      url: "/upload",
      headers: { "content-type": "application/json" },
      payload: body(2 * MiB),
    });
    expect(accepted.statusCode).toBe(200);

    const refused = await app.inject({
      method: "POST",
      url: "/upload",
      headers: { "content-type": "application/json" },
      payload: body(4 * MiB),
    });
    expect(refused.statusCode).toBe(413);
  });
});
