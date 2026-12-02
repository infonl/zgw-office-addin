# ZGW Office Addin

[![GitHub CI](https://github.com/infonl/zgw-office-addin/actions/workflows/build-release-deploy.yaml/badge.svg?branch=main)](https://github.com/infonl/zgw-office-addin/actions/workflows/build-release-deploy.yaml)
[![Codecov](https://codecov.io/gh/infonl/zgw-office-addin/branch/main/graph/badge.svg)](https://app.codecov.io/gh/infonl/zgw-office-addin/)
[![License](https://img.shields.io/badge/License-EUPL_1.2-blue.svg)](https://opensource.org/license/eupl-1-2/)

Microsoft Office add-in for integration with Dimpact's PodiumD.

## Project Description

This monorepo contains a Microsoft Office add-in designed to integrate with Dimpact's PodiumD platform. The add-in enables seamless interaction between Microsoft Office applications (primarily Word) and PodiumD services, enhancing productivity and streamlining workflows for municipal document management.

Besides this readme, the following documentation is available:
- [Architecture Overview](docs/architecture): Architectural diagrams and explanations of the system's components and their interactions.
- [Development Setup](docs/development): Instructions for setting up the development environment, including prerequisites and configuration.
- [Manuals](docs/manuals): Manuals for administrators and end-users on how to install, configure, and use the Office Add-in.

## Project Structure

The project is organized as a monorepo using npm workspaces:

- **office-add-in**: Front-end Office add-in component
  - Built with TypeScript and Office JS API
  - Provides the UI and interaction within Office applications
  - Configured for Word integration by default

- **office-backend**: Backend service component
  - Provides API endpoints for the add-in
  - Built with TypeScript and Fastify

## Build Tools and Requirements

This project uses the following build tools and technologies:

- **Turborepo**: For build orchestration and monorepo management
- **npm**: Package manager (version managed via Node.js installation)
- **TypeScript**: For type-safe JavaScript development
- **Webpack**: For bundling the Office add-in
- **Fastify**: For the backend API server

## Development Setup

More details on the development setup can be found in the [development setup documentation](docs/development/README.md).

### Prerequisites

- **Node.js**: Use the version specified in `.nvmrc`
  ```bash
  # Install and use the correct Node.js version with nvm
  nvm install
  nvm use
  ```
- **npm**: Comes bundled with Node.js, (version is specified in `packageManager` field)

  ```bash
  # Check npm version
  npm --version

  # Update npm if needed
  npm install -g npm@latest
  ```

- **Microsoft Office**: Desktop version for local testing

## License

This project is licensed under the EUPL-1.2-or-later - see the [LICENSE](LICENSE.md) file for details.

## OpenAPI Types & TypeScript

This repository uses automatically generated TypeScript types from the backend OpenAPI specifications.

The specifications in `resources/api-specs/` are the Zaken, Documenten and Catalogi specs of the Open Zaak version in
`docker-compose.yml`; `npm run types` generates the types from them without network access.

- After changing the Open Zaak version in `docker-compose.yml`, run `scripts/update-api-specs.sh` and `npm run types`.
  Do not edit the specs by hand.
- CI fails when the specs are of another Open Zaak version (`scripts/update-api-specs.sh --check`). On Renovate PRs that
  bump Open Zaak, the `Update API specs` workflow updates and pushes the specs. Until that push, the check on the first
  commit of the PR fails; it passes on the pushed commit.
- The check compares only the Open Zaak version in the header of each spec, not its content, so it does not detect hand
  edits.
- The e2e tests run against the Open Zaak version in `docker-compose.yml` and against the other Open Zaak versions of
  supported PodiumD releases, listed in `.github/workflows/e2e.yml`.

### Using ApiType

The generic `ApiType` type from `generated/api-type.ts` allows to directly retrieve a schema type from any OpenAPI spec:

```typescript
import { ApiType } from "./generated/api-type";

// For the DRC API:
type MyDRCSchema = ApiType<
  "SchemaName",
  import("./generated/drc-types").components
>;
```

### More information

- See the files in `generated/` for all available types.
- Types are automatically regenerated when the OpenAPI specs are updated.

## MSAL Environment Variables for local Graph authentication

Microsoft Office API cannot generate a valid authentication token for `localhost` due to Microsoft security restrictions. As a result, local development requires a fallback to MSAL (Microsoft Authentication Library) for Graph authentication.

- The authentication provider automatically falls back to MSAL when running locally (`APP_ENV=local`).
- MSAL requires explicit environment variables to be set for authentication to work in local development.

### Required MSAL Environment Variables

Set these variables in your `.env.local.frontend` file :

- `APP_ENV=local`
- `MSAL_CLIENT_ID`: Azure AD Application (client) ID
- `MSAL_AUTHORITY`: Authority URL (e.g. `https://login.microsoftonline.com/<tenant-id>`)
- `MSAL_REDIRECT_URI`: Redirect URI for your app (e.g. `https://localhost:3000/auth-callback`)
- `MSAL_SCOPES`: api://localhost:3000/<client-id>/access_as_user
- `MSAL_SECRET`: Azure AD Secret value


### Notes

- These variables are required for all local development environments (Docker, Webpack, etc).
- The fallback logic is implemented in `OfficeGraphAuthService.ts`.
- For production, authentication uses Office SSO and does not require these MSAL variables.

