#!/bin/sh
#
# SPDX-FileCopyrightText: 2025 INFO.nl
# SPDX-License-Identifier: EUPL-1.2+
#
####
# This script is used to set up the environment for the Office Add-in.
# It will ensure that the manifest file and the useHttp.ts file are correctly configured
# for the environment they are deployed in.
#
# To test this script locally, you can use the entrypoint.test.sh script.

# Application version for metrics. This can be set via environment variable or defaults to 'unknown'.
# The dockerfile sets this variable during build time, and the CI build pipeline sets it to the determined version.
APP_VERSION="${APP_VERSION:-unknown}"
# Application environment. The default is 'production', but can be overridden via environment variable.
# Values 'local' and 'production' have special meaning in the application code, but this variable can be
# used for any custom environment labeling for other environments, such as 'test' or 'acc'.
APP_ENV="${APP_ENV:-production}"
echo "Starting $APP_ENV ZGW Office Add-in version $APP_VERSION"

####
# Optionally set the location to the NGINX public HTML directory, defaults to /usr/share/nginx/html.
NGINX_PUBLIC_HTML="${NGINX_PUBLIC_HTML:-/usr/share/nginx/html}"
# For testing purposes, you can set the NGINX config directory and templates directory.
NGINX_TEMPLATES_DIR="${NGINX_TEMPLATES_DIR:-/etc/nginx}"
NGINX_CONFIG_FILE="${NGINX_CONFIG_FILE:-/etc/nginx/conf.d/default.conf}"

# Copy static files from the read-only staging directory (/app/html) into the
# writable html volume mount so the manifest and URL rewrites below can run.
echo "Copying static files from /app/html to $NGINX_PUBLIC_HTML..."
cp -r /app/html/. "$NGINX_PUBLIC_HTML/"

####
# To ensure the manifest for the Office Add-in is correctly configured,
# we need to rewrite the URLs in the manifests manifest-office.xml and manifest-outlook.xml.

# These have to match exactly with the used values in the manifest files!
TO_REPLACE_CLIENT_ID="10000000-0001-1001-1001-100000000001"
TO_REPLACE_URL="localhost:3000"
TO_REPLACE_ENV_INDICATOR="TO_REPLACE_ENV_INDICATOR"
TO_REPLACE_ENV_DESCRIPTION="TO_REPLACE_ENV_DESCRIPTION"

# MSAL client ID has be set via environment variables.
MSAL_CLIENT_ID="${MSAL_CLIENT_ID:-your-client-id}"

# Validate that MSAL_CLIENT_ID is properly configured and not using the placeholder.
if [ -z "$MSAL_CLIENT_ID" ] || [ "$MSAL_CLIENT_ID" = "your-client-id" ]; then
  echo "Error: MSAL_CLIENT_ID environment variable must be set to a valid Azure AD application (client) ID." >&2
  exit 1
fi

# Function to escape XML special characters (POSIX-compatible)
xml_escape() {
  printf '%s' "$1" | \
    sed -e 's/&/\&amp;/g' \
        -e 's/</\&lt;/g' \
        -e 's/>/\&gt;/g' \
        -e 's/"/\&quot;/g' \
        -e "s/'/\&apos;/g"
}

# Determine the display name based on the application environment.
# For production, we use a simple name, for other environments we append the environment name for clarity.
if [ "$APP_ENV" = "production" ]; then
  ENV_INDICATOR=""
  ENV_DESCRIPTION=""
  ENV_INDICATOR_ESCAPED_FOR_SED=""
  ENV_DESCRIPTION_ESCAPED_FOR_SED=""
else
  APP_ENV_XML_SAFE="$(xml_escape "$APP_ENV")"
  ENV_INDICATOR=" ($APP_ENV_XML_SAFE)"
  ENV_DESCRIPTION=" Specifiek voor omgeving $APP_ENV_XML_SAFE."
  # Escape & for sed replacement
  ENV_INDICATOR_ESCAPED_FOR_SED=$(printf '%s' "$ENV_INDICATOR" | sed 's/&/\\&/g')
  ENV_DESCRIPTION_ESCAPED_FOR_SED=$(printf '%s' "$ENV_DESCRIPTION" | sed 's/&/\\&/g')
fi

# Optionally set the frontend URL to use, defaults to https://localhost:3000.
FRONTEND_URL="${FRONTEND_URL:-https://localhost:3000}"
FRONTEND_API="$(echo "$FRONTEND_URL" | sed 's/https/api/' | sed 's/http/api/')/${MSAL_CLIENT_ID}"
MANIFEST_OFFICE_FILE="${NGINX_PUBLIC_HTML}/manifest-office.xml"
MANIFEST_OUTLOOK_FILE="${NGINX_PUBLIC_HTML}/manifest-outlook.xml"

echo "MSAL Client ID is set to ${MSAL_CLIENT_ID}."
echo "Frontend URL is set to ${FRONTEND_URL}."
echo "Frontend API is set to ${FRONTEND_API}."
echo "Display name for manifest is appended with '${ENV_INDICATOR}'."
echo "Description for manifest is appended with '${ENV_DESCRIPTION}'."
for MANIFEST_FILE in "$MANIFEST_OFFICE_FILE" "$MANIFEST_OUTLOOK_FILE"; do
  [ -f "$MANIFEST_FILE" ] || continue
  sed -i -e "s|http://${TO_REPLACE_URL}|${FRONTEND_URL}|g" "$MANIFEST_FILE"
  sed -i -e "s|https://${TO_REPLACE_URL}|${FRONTEND_URL}|g" "$MANIFEST_FILE"
  sed -i -e "s|api://${TO_REPLACE_URL}/${TO_REPLACE_CLIENT_ID}|$FRONTEND_API|g" "$MANIFEST_FILE"
  sed -i -e "s|<Id>${TO_REPLACE_CLIENT_ID}</Id>|<Id>${MSAL_CLIENT_ID}</Id>|g" "$MANIFEST_FILE"
  sed -i -e "s|${TO_REPLACE_ENV_INDICATOR}|${ENV_INDICATOR_ESCAPED_FOR_SED}|g" "$MANIFEST_FILE"
  sed -i -e "s|${TO_REPLACE_ENV_DESCRIPTION}|${ENV_DESCRIPTION_ESCAPED_FOR_SED}|g" "$MANIFEST_FILE"
done

####
# Validate the rewritten manifests, so a misconfigured deployment fails at startup instead of
# serving a manifest that Office rejects. The full Microsoft validation runs in CI on the
# unrewritten manifests; these checks cover what the rewrite above and the build can break.
MANIFEST_ERRORS=0
manifest_error() {
  echo "Error: $1: $2" >&2
  MANIFEST_ERRORS=$((MANIFEST_ERRORS + 1))
}

for MANIFEST_FILE in "$MANIFEST_OFFICE_FILE" "$MANIFEST_OUTLOOK_FILE"; do
  # Both manifests are part of the image, so a missing one means the static files were not staged.
  if [ ! -f "$MANIFEST_FILE" ]; then
    manifest_error "$MANIFEST_FILE" "manifest is missing."
    continue
  fi

  # Office requires the add-in version to be at least 1.0, in the form n[.n[.n[.n]]].
  # The build derives it from the package.json version prefixed with "1.", so it differs from
  # APP_VERSION (see docs/manuals/setup-manifest.md).
  MANIFEST_VERSION="$(sed -n 's|.*<Version>\(.*\)</Version>.*|\1|p' "$MANIFEST_FILE" | head -n 1)"
  echo "Manifest $MANIFEST_FILE has version $MANIFEST_VERSION."
  if ! printf '%s' "$MANIFEST_VERSION" | grep -Eq '^[0-9]+(\.[0-9]+){0,3}$'; then
    manifest_error "$MANIFEST_FILE" "version '$MANIFEST_VERSION' is not of the form n[.n[.n[.n]]]."
  elif [ "${MANIFEST_VERSION%%.*}" -lt 1 ]; then
    manifest_error "$MANIFEST_FILE" "version '$MANIFEST_VERSION' is lower than 1.0."
  fi

  # All placeholders must have been replaced.
  if grep -q -e "TO_REPLACE_" -e "$TO_REPLACE_CLIENT_ID" "$MANIFEST_FILE"; then
    manifest_error "$MANIFEST_FILE" "unreplaced placeholders found:"
    grep -n -e "TO_REPLACE_" -e "$TO_REPLACE_CLIENT_ID" "$MANIFEST_FILE" >&2
  fi

  # Office only loads add-in resources over HTTPS (for example when FRONTEND_URL uses http://).
  if grep -q -E 'DefaultValue="http://|>http://' "$MANIFEST_FILE"; then
    manifest_error "$MANIFEST_FILE" "URLs must use https://:"
    grep -n -E 'DefaultValue="http://|>http://' "$MANIFEST_FILE" >&2
  fi
done

if [ "$MANIFEST_ERRORS" -gt 0 ]; then
  echo "Error: $MANIFEST_ERRORS manifest validation error(s), refusing to start." >&2
  exit 1
fi
echo "Manifests validated."

####
# To ensure the Office Add-in frontend can communicate with the backend,
# we need to rewrite the URL in the useHttp.ts file to point to the correct
# backend service.

# The backend proxy URL is set to /proxy on frontend NGINX server.
BACKEND_PROXY_URL="${FRONTEND_URL}/proxy"
ENABLE_HTTPS="${ENABLE_HTTPS:-false}"

echo "Backend proxy URL is set to ${BACKEND_PROXY_URL}. Rewriting references."
find "$NGINX_PUBLIC_HTML" -type f -exec sed -i \
  -e "s|https\?://localhost:3003|$BACKEND_PROXY_URL|g" {} +

###
BACKEND_URL="${BACKEND_URL%/}"
# Create main NGINX config from template
echo "Creating NGINX config file at '$NGINX_CONFIG_FILE' from '$NGINX_TEMPLATES_DIR/nginx.conf.template'."
echo "Using backend URL: '$BACKEND_URL' to connect to backend service."
sed "s|__BACKEND_URL__|$BACKEND_URL|g" "$NGINX_TEMPLATES_DIR/nginx.conf.template" > "$NGINX_CONFIG_FILE"

# Optionally append HTTPS config (ie. for local testing)
if [ "$ENABLE_HTTPS" = "true" ]; then
  echo "Creating NGINX config file at '$NGINX_CONFIG_FILE' from '$NGINX_TEMPLATES_DIR/nginx.https.template'."
  sed "s|__BACKEND_URL__|$BACKEND_URL|g" "$NGINX_TEMPLATES_DIR/nginx.https.template" >> "$NGINX_CONFIG_FILE"
fi

# Set the maximum upload size to provided value or default to 80M
MAX_BODY_SIZE="${MAX_BODY_SIZE:-80M}"
echo "Setting maximum upload size to $MAX_BODY_SIZE."
sed -i -e "s|__MAX_BODY_SIZE__|$MAX_BODY_SIZE|g" "$NGINX_CONFIG_FILE"

# Hosts other than this one that may frame the add-in pages (CSP frame-ancestors). Microsoft does
# not publish a fixed list of the Office hosts that frame add-ins; the default covers Office on the
# web, Outlook on the web and the desktop apps.
DEFAULT_FRAME_ANCESTORS="https://*.officeapps.live.com https://*.office.com https://*.office365.com https://*.cloud.microsoft https://*.sharepoint.com"
FRAME_ANCESTORS="${FRAME_ANCESTORS:-$DEFAULT_FRAME_ANCESTORS}"
# The value ends up inside a quoted nginx header and a sed replacement, so only allow
# the characters a CSP host source list needs.
if ! printf '%s' "$FRAME_ANCESTORS" | grep -Eq "^[A-Za-z0-9:/.*' _-]+$"; then
  echo "Error: FRAME_ANCESTORS '$FRAME_ANCESTORS' contains characters that are not allowed in a list of hosts." >&2
  exit 1
fi
SECURITY_HEADERS_FILE="$(dirname "$NGINX_CONFIG_FILE")/security-headers.inc"
echo "Allowing the add-in to be framed by: $FRAME_ANCESTORS."
echo "Creating security headers file at '$SECURITY_HEADERS_FILE'."
sed "s|__FRAME_ANCESTORS__|$FRAME_ANCESTORS|g" "$NGINX_TEMPLATES_DIR/security-headers.template" > "$SECURITY_HEADERS_FILE"
sed -i -e "s|__SECURITY_HEADERS_FILE__|$SECURITY_HEADERS_FILE|g" "$NGINX_CONFIG_FILE"

###
# Create a static metrics.txt file to expose the current version of the application for prometheus scraping.
cat <<EOF > "$NGINX_PUBLIC_HTML/metrics.txt"
# HELP app_version Application version
# TYPE app_version gauge
app_version{version="$APP_VERSION"} 1
EOF
