/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

const UNITS: Record<string, number> = { "": 1, k: 1024, m: 1024 ** 2, g: 1024 ** 3 };

/**
 * Converts a size in nginx notation (e.g. `80M`, `512k`, `1024`) to bytes, so the backend can use
 * the same MAX_BODY_SIZE value as the frontend's `client_max_body_size`. `0` means unlimited.
 */
export function toBytes(size: string): number {
  const match = /^(\d+)([kmg]?)$/i.exec(size.trim());
  if (!match) throw new Error(`Invalid size '${size}', expected e.g. 80M, 512k or 1024`);

  const bytes = Number(match[1]) * UNITS[match[2].toLowerCase()];
  return bytes === 0 ? Number.MAX_SAFE_INTEGER : bytes;
}
