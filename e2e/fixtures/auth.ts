/*
 * SPDX-FileCopyrightText: 2026 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import { createPrivateKey, sign } from "crypto";
import { readFileSync } from "fs";
import path from "path";

/**
 * Must match the backend's MSAL_CLIENT_ID / MSAL_AUTHORITY in docker-compose.e2e.yml.
 * The backend verifies tokens against AUTH_TEST_JWKS there, which holds the public half
 * of test-signing-key.pem. That key is for e2e tests only and is trusted nowhere else.
 */
const E2E_CLIENT_ID = "e2e-client-id";
const E2E_TENANT_ID = "e2e00000-0000-0000-0000-000000000000";
const E2E_KEY_ID = "e2e-test-key";

const privateKey = createPrivateKey(readFileSync(path.join(__dirname, "test-signing-key.pem")));

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Builds an RS256 JWT, signed with the e2e test key, that the backend's TokenService accepts. */
export function makeTestJwt(preferredUsername = "e2e-user", name = "E2E User"): string {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url({ alg: "RS256", typ: "JWT", kid: E2E_KEY_ID });
  const payload = b64url({
    iss: `https://login.microsoftonline.com/${E2E_TENANT_ID}/v2.0`,
    aud: E2E_CLIENT_ID,
    iat: now,
    nbf: now,
    exp: now + 60 * 60,
    preferred_username: preferredUsername,
    name,
  });
  const signature = sign("sha256", Buffer.from(`${header}.${payload}`), privateKey).toString(
    "base64url",
  );
  return `${header}.${payload}.${signature}`;
}
