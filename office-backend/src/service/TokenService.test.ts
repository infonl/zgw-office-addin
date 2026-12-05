/*
 * SPDX-FileCopyrightText: 2025 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import { describe, it, expect, beforeAll } from "vitest";
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  SignJWT,
  type CryptoKey,
  type JWK,
} from "jose";
import { TokenService } from "./TokenService";
import { Unauthorized } from "../exception/Unauthorized";

const tenantId = "11111111-1111-1111-1111-111111111111";
const clientId = "22222222-2222-2222-2222-222222222222";
const issuerV2 = `https://login.microsoftonline.com/${tenantId}/v2.0`;
const issuerV1 = `https://sts.windows.net/${tenantId}/`;
const applicationIdUri = `api://addin.example.com/${clientId}`;
const kid = "test-key";

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

describe("TokenService", () => {
  let privateKey: CryptoKey;
  let otherPrivateKey: CryptoKey;
  let jwks: { keys: JWK[] };
  let service: TokenService;

  beforeAll(async () => {
    const pair = await generateKeyPair("RS256");
    privateKey = pair.privateKey;
    otherPrivateKey = (await generateKeyPair("RS256")).privateKey;
    jwks = { keys: [{ ...(await exportJWK(pair.publicKey)), kid, alg: "RS256", use: "sig" }] };
    service = new TokenService({
      tenantId,
      clientId,
      applicationIdUri,
      keys: createLocalJWKSet(jwks),
    });
  });

  const sign = (
    claims: Record<string, unknown> = {},
    options: {
      key?: CryptoKey;
      issuer?: string;
      audience?: string;
      expiresIn?: string | null;
      notBefore?: string | null;
    } = {},
  ) => {
    const jwt = new SignJWT({ preferred_username: "user@example.com", name: "User", ...claims })
      .setProtectedHeader({ alg: "RS256", kid })
      .setIssuedAt()
      .setIssuer(options.issuer ?? issuerV2)
      .setAudience(options.audience ?? clientId);
    if (options.expiresIn !== null) jwt.setExpirationTime(options.expiresIn ?? "1h");
    if (options.notBefore !== null) jwt.setNotBefore(options.notBefore ?? "0s");
    return jwt.sign(options.key ?? privateKey);
  };

  it("throws Unauthorized if no token is provided", async () => {
    await expect(service.getTokenInfo(undefined)).rejects.toThrow(Unauthorized);
    await expect(service.getTokenInfo("")).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized if the token is not a JWT", async () => {
    await expect(service.getTokenInfo("Bearer not-a-jwt")).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for an unsigned alg:none token that carries the expected claims", async () => {
    const unsigned = `${b64url({ alg: "none", typ: "JWT" })}.${b64url({
      preferred_username: "attacker",
      name: "Attacker",
      iss: issuerV2,
      aud: clientId,
      exp: Math.floor(Date.now() / 1000) + 3600,
    })}.`;

    await expect(service.getTokenInfo(`Bearer ${unsigned}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for a token signed with a key outside the tenant's key set", async () => {
    const token = await sign({}, { key: otherPrivateKey });
    await expect(service.getTokenInfo(`Bearer ${token}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for a token whose payload was tampered with", async () => {
    const [header, , signature] = (await sign()).split(".");
    const forged = `${header}.${b64url({ preferred_username: "admin", name: "Admin", iss: issuerV2, aud: clientId })}.${signature}`;
    await expect(service.getTokenInfo(`Bearer ${forged}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for a token from another tenant", async () => {
    const token = await sign({}, { issuer: "https://login.microsoftonline.com/other-tenant/v2.0" });
    await expect(service.getTokenInfo(`Bearer ${token}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for a token meant for another application", async () => {
    const token = await sign({}, { audience: "https://graph.microsoft.com" });
    await expect(service.getTokenInfo(`Bearer ${token}`)).rejects.toThrow(Unauthorized);

    const otherApp = await sign({}, { audience: "api://localhost:3000/another-client-id" });
    await expect(service.getTokenInfo(`Bearer ${otherApp}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for another application ID URI that ends with the client ID", async () => {
    const token = await sign({}, { audience: `api://other.example.com/${clientId}` });
    await expect(service.getTokenInfo(`Bearer ${token}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for an expired token", async () => {
    const token = await sign({}, { expiresIn: "-5 minutes" });
    await expect(service.getTokenInfo(`Bearer ${token}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for a token without expiry", async () => {
    const token = await sign({}, { expiresIn: null });
    await expect(service.getTokenInfo(`Bearer ${token}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for a token that is not valid yet", async () => {
    const token = await sign({}, { notBefore: "5 minutes" });
    await expect(service.getTokenInfo(`Bearer ${token}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized for a token without not-before", async () => {
    const token = await sign({}, { notBefore: null });
    await expect(service.getTokenInfo(`Bearer ${token}`)).rejects.toThrow(Unauthorized);
  });

  it("throws Unauthorized if a valid token misses the required claims", async () => {
    const noUsername = await sign({ preferred_username: undefined });
    await expect(service.getTokenInfo(`Bearer ${noUsername}`)).rejects.toThrow(Unauthorized);

    const noName = await sign({ name: undefined });
    await expect(service.getTokenInfo(`Bearer ${noName}`)).rejects.toThrow(Unauthorized);
  });

  it("returns the user info for a valid v2 token", async () => {
    const token = await sign({ uti: "abc" });
    await expect(service.getTokenInfo(`Bearer ${token}`)).resolves.toEqual({
      preferredUsername: "user@example.com",
      name: "User",
      uti: "abc",
    });
  });

  it("returns the user info for a valid v1 token with the application ID URI as audience", async () => {
    const token = await sign({}, { issuer: issuerV1, audience: applicationIdUri });
    await expect(service.getTokenInfo(`Bearer ${token}`)).resolves.toMatchObject({
      preferredUsername: "user@example.com",
      name: "User",
    });
  });

  describe("fromMsalConfig", () => {
    it("derives the tenant from the authority and verifies against the given test key set", async () => {
      const fromConfig = TokenService.fromMsalConfig({
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        testJwks: JSON.stringify(jwks),
      });

      const token = await sign();
      await expect(fromConfig.getTokenInfo(`Bearer ${token}`)).resolves.toMatchObject({
        preferredUsername: "user@example.com",
      });
    });

    it("throws if the authority holds no tenant", () => {
      expect(() =>
        TokenService.fromMsalConfig({ clientId, authority: "https://login.microsoftonline.com/" }),
      ).toThrow();
    });

    it.each(["contoso.onmicrosoft.com", "common", "organizations"])(
      "throws if the authority holds %s instead of a tenant ID",
      (tenant) => {
        expect(() =>
          TokenService.fromMsalConfig({
            clientId,
            authority: `https://login.microsoftonline.com/${tenant}`,
          }),
        ).toThrow(/tenant ID/);
      },
    );

    it.each([
      ["https://addin.example.com", `api://addin.example.com/${clientId}`],
      ["https://addin.example.com/", `api://addin.example.com/${clientId}`],
      ["https://localhost:3000", `api://localhost:3000/${clientId}`],
      ["https://example.com/office-addin", `api://example.com/office-addin/${clientId}`],
    ])("accepts the application ID URI derived from frontend URL %s", async (frontendUrl, uri) => {
      const fromConfig = TokenService.fromMsalConfig({
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        frontendUrl,
        testJwks: JSON.stringify(jwks),
      });

      const token = await sign({}, { issuer: issuerV1, audience: uri });
      await expect(fromConfig.getTokenInfo(`Bearer ${token}`)).resolves.toMatchObject({
        preferredUsername: "user@example.com",
      });
      const other = await sign(
        {},
        { issuer: issuerV1, audience: `api://other.example.com/${clientId}` },
      );
      await expect(fromConfig.getTokenInfo(`Bearer ${other}`)).rejects.toThrow(Unauthorized);
    });

    it("accepts only the bare client ID as audience when no frontend URL is configured", async () => {
      const fromConfig = TokenService.fromMsalConfig({
        clientId,
        authority: `https://login.microsoftonline.com/${tenantId}`,
        testJwks: JSON.stringify(jwks),
      });

      await expect(fromConfig.getTokenInfo(`Bearer ${await sign()}`)).resolves.toBeDefined();
      const v1 = await sign({}, { issuer: issuerV1, audience: applicationIdUri });
      await expect(fromConfig.getTokenInfo(`Bearer ${v1}`)).rejects.toThrow(Unauthorized);
    });
  });
});
