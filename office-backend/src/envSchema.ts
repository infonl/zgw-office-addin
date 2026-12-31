/*
 * SPDX-FileCopyrightText: 2025 INFO.nl
 * SPDX-License-Identifier: EUPL-1.2+
 */

import dotenv from "dotenv";
import { z } from "zod";
import path from "path";

// Only load .env file when running locally (not in production/Kubernetes)
if (!process.env.APP_ENV || process.env.APP_ENV === "local") {
  try {
    const envPath = path.resolve(__dirname, "../../.env");
    const result = dotenv.config({ path: envPath });
    if (result.error) {
      console.warn("Could not load .env file, using environment variables directly");
    }
  } catch (pathError) {
    console.warn("Could not resolve .env path, using environment variables directly", pathError);
  }
}

export const envSchema = z.object({
  APP_ENV: z.enum(["local", "production"]).or(z.string()).default("production"),
  JWT_SECRET: z.string().min(1),
  API_BASE_URL: z.string().url(),
  FRONTEND_URL: z.string().url().optional(),
  KEY_PATH: z.string().min(1).optional(),
  CERT_PATH: z.string().min(1).optional(),
  CA_CERT_PATH: z.string().min(1).optional(),
  PORT: z.string().min(1).optional(),
  // Maximum request body size in nginx notation (e.g. 80M); keep equal to the frontend's MAX_BODY_SIZE
  MAX_BODY_SIZE: z.string().min(1).default("80M"),
  MSAL_CLIENT_ID: z.string().min(1),
  MSAL_AUTHORITY: z.string().url(),
  // Application ID URI of the add-in app registration (api://<host>/<clientId>), accepted as token audience
  MSAL_APPLICATION_ID_URI: z.string().min(1).optional(),
  // Inline JWKS to verify tokens against instead of Entra ID; e2e tests only, refused in production
  AUTH_TEST_JWKS: z.string().min(1).optional(),
});

export const envServer = envSchema.safeParse({
  APP_ENV: process.env.APP_ENV,
  JWT_SECRET: process.env.JWT_SECRET,
  API_BASE_URL: process.env.API_BASE_URL,
  FRONTEND_URL: process.env.FRONTEND_URL,
  KEY_PATH: process.env.KEY_PATH,
  CERT_PATH: process.env.CERT_PATH,
  CA_CERT_PATH: process.env.CA_CERT_PATH,
  PORT: process.env.PORT,
  MAX_BODY_SIZE: process.env.MAX_BODY_SIZE,
  MSAL_CLIENT_ID: process.env.MSAL_CLIENT_ID,
  MSAL_AUTHORITY: process.env.MSAL_AUTHORITY,
  MSAL_APPLICATION_ID_URI: process.env.MSAL_APPLICATION_ID_URI,
  AUTH_TEST_JWKS: process.env.AUTH_TEST_JWKS,
});

if (!envServer.success) {
  console.error("Environment variable validation failed:", envServer.error.issues);
  throw new Error("There is an error with the server environment variables");
}

if (envServer.data.AUTH_TEST_JWKS && envServer.data.APP_ENV === "production") {
  throw new Error("AUTH_TEST_JWKS must not be set in production");
}

export const envServerSchema = envServer.data;

type EnvSchemaType = z.infer<typeof envSchema>;

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace NodeJS {
    // Declaration merging with NodeJS.ProcessEnv needs an interface.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type, @typescript-eslint/consistent-type-definitions
    interface ProcessEnv extends EnvSchemaType {}
  }
}
