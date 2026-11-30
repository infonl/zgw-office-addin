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
  /** Client ID of the add-in app registration; the token audience must refer to it. */
  clientId: string;
  /** Key set used to verify the token signature. */
  keys: JWTVerifyGetKey;
};

type EntraClaims = { preferred_username?: string; name?: string; uti?: string };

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
   */
  public static fromMsalConfig(options: {
    clientId: string;
    authority: string;
    testJwks?: string;
  }): TokenService {
    const tenantId = new URL(options.authority).pathname.split("/").filter(Boolean)[0];
    if (!tenantId)
      throw new Error(`Cannot derive tenant ID from MSAL authority ${options.authority}`);

    const keys = options.testJwks
      ? createLocalJWKSet(JSON.parse(options.testJwks) as JSONWebKeySet)
      : createRemoteJWKSet(
          new URL(`https://login.microsoftonline.com/${tenantId}/discovery/v2.0/keys`),
        );

    return new TokenService({ tenantId, clientId: options.clientId, keys });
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
   * Office SSO tokens carry either the bare client ID (v2 tokens) or the application ID URI
   * `api://<host>/<clientId>` (v1 tokens) as audience.
   */
  private isIntendedAudience(aud: string | string[] | undefined): boolean {
    const audiences = Array.isArray(aud) ? aud : aud ? [aud] : [];
    const { clientId } = this.config;
    return audiences.some(
      (value) =>
        value === clientId || (value.startsWith("api://") && value.endsWith(`/${clientId}`)),
    );
  }
}
