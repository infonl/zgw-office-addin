/*
 * SPDX-FileCopyrightText: 2025 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import {
  createLocalJWKSet,
  createRemoteJWKSet,
  jwtVerify,
  type JSONWebKeySet,
  type JWTVerifyGetKey,
} from "jose";
import { Unauthorized } from "../exception/Unauthorized";
import type { TokenInfo } from "../dto/TokenInfo";

export type TokenServiceConfig = {
  /** Entra ID tenant the token must be issued by. */
  tenantId: string;
  /** Client ID of the add-in app registration; v2 tokens carry it as audience. */
  clientId: string;
  /** Application ID URI of the add-in app registration (`api://<host>/<clientId>`); v1 tokens carry it as audience. */
  applicationIdUri?: string;
  /** Key set used to verify the token signature. */
  keys: JWTVerifyGetKey;
};

type EntraClaims = { preferred_username?: string; name?: string; uti?: string };

const TENANT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class TokenService {
  private readonly issuers: string[];

  constructor(private readonly config: TokenServiceConfig) {
    this.issuers = [
      `https://login.microsoftonline.com/${config.tenantId}/v2.0`,
      `https://sts.windows.net/${config.tenantId}/`,
    ];
  }

  /**
   * Builds a TokenService from MSAL settings. The tenant's public signing keys are fetched
   * from Entra ID, unless `testJwks` (a JWKS JSON document) is given, which is meant for e2e tests only.
   * The application ID URI is derived from `frontendUrl` the same way the frontend builds its scope:
   * `https://<host>[/<path>]` becomes `api://<host>[/<path>]/<clientId>`.
   */
  public static fromMsalConfig(options: {
    clientId: string;
    authority: string;
    frontendUrl?: string;
    testJwks?: string;
  }): TokenService {
    const tenantId = new URL(options.authority).pathname.split("/").filter(Boolean)[0];
    // Tokens carry the tenant GUID in `iss`; a domain or "common"/"organizations" would make every token fail
    if (!tenantId || !TENANT_ID.test(tenantId))
      throw new Error(
        `MSAL authority ${options.authority} must end with the tenant ID (a GUID), not a domain name or common/organizations`,
      );

    const keys = options.testJwks
      ? createLocalJWKSet(JSON.parse(options.testJwks) as JSONWebKeySet)
      : createRemoteJWKSet(
          new URL(`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`),
        );

    const applicationIdUri = options.frontendUrl
      ? `api://${options.frontendUrl.replace(/^https?:\/\//, "").replace(/\/+$/, "")}/${options.clientId}`
      : undefined;

    return new TokenService({ tenantId, clientId: options.clientId, applicationIdUri, keys });
  }

  public async getTokenInfo(token?: string): Promise<TokenInfo> {
    if (!token) throw new Unauthorized();
    try {
      const cleanedToken = String(token).replace("Bearer ", "");

      const { payload } = await jwtVerify<EntraClaims>(cleanedToken, this.config.keys, {
        issuer: this.issuers,
        algorithms: ["RS256"],
        requiredClaims: ["exp", "nbf"],
      });

      if (!this.isIntendedAudience(payload.aud)) throw new Unauthorized();
      if (!payload.preferred_username || !payload.name) throw new Unauthorized();

      return {
        preferredUsername: payload.preferred_username,
        name: payload.name,
        uti: payload.uti,
      };
    } catch {
      throw new Unauthorized();
    }
  }

  /**
   * Office SSO tokens carry either the bare client ID (v2 tokens) or the configured application ID URI
   * (v1 tokens) as audience. Any other value, including another URI that ends with the client ID, is refused.
   */
  private isIntendedAudience(aud: string | string[] | undefined): boolean {
    const audiences = Array.isArray(aud) ? aud : aud ? [aud] : [];
    const { clientId, applicationIdUri } = this.config;
    return audiences.some((value) => value === clientId || value === applicationIdUri);
  }
}
