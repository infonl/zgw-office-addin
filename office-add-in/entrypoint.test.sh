#!/bin/sh
#
# SPDX-FileCopyrightText: 2025 INFO.nl
# SPDX-License-Identifier: EUPL-1.2+
#

# Ensure the script runs from its own directory
SCRIPT_DIR="$(cd -- "$(dirname -- "$0")" && pwd)"
cd "$SCRIPT_DIR" || exit

# Simple script to test the entrypoint script in a controlled environment.
#
# There are no automated checks, so the user has to manually verify the replacement is correct.
# The final output of this script is the diff between the original and test src directories to
# make the manual verification easier.

# Define paths
ROOT_DIR="$(pwd)"
SRC_DIR="$ROOT_DIR/src"
MANIFEST_OFFICE_FILE="$ROOT_DIR/manifest-office.xml"
MANIFEST_OUTLOOK_FILE="$ROOT_DIR/manifest-outlook.xml"
TEST_DIR="$ROOT_DIR/build/test"
TEST_SRC="$TEST_DIR/src"
TEST_MANIFEST_OFFICE="$TEST_DIR/manifest-office.xml"
TEST_MANIFEST_OUTLOOK="$TEST_DIR/manifest-outlook.xml"

# Clean and recreate test environment
rm -rf "$TEST_DIR"
mkdir -p "$TEST_DIR"

# Copy source directory and manifest files
if [ ! -f "$MANIFEST_OFFICE_FILE" ]; then
  echo "Error: $MANIFEST_OFFICE_FILE does not exist." >&2
  exit 1
fi
cp "$MANIFEST_OFFICE_FILE" "$TEST_MANIFEST_OFFICE"
if [ ! -f "$MANIFEST_OUTLOOK_FILE" ]; then
  echo "Error: $MANIFEST_OUTLOOK_FILE does not exist." >&2
  exit 1
fi
cp "$MANIFEST_OUTLOOK_FILE" "$TEST_MANIFEST_OUTLOOK"

touch "$TEST_DIR/sed.log"
# Save the real sed path
# Override sed in the test environment
sed() {
  echo "[MOCK SED] $@" >> "$LOG_DIR/sed.log"

  # Inject an empty backup suffix for in-place editing with BSD sed (GNU sed needs none)
  if [ "$1" = "-i" ] && ! command sed --version >/dev/null 2>&1; then
    shift
    command sed -i '' "$@"
  else
    command sed "$@"
  fi
}
# Export for subshells in bash only; in other shells (e.g. dash) "export -f" exits the script
if [ -n "$BASH_VERSION" ]; then
  export -f sed
fi

# Set test environment variables
export FRONTEND_URL="https://testfrontend.com"
export BACKEND_PUBLIC_URL="https://testfrontend.com/proxy/"
export BACKEND_URL="https://testbackend.com/"
export NGINX_PUBLIC_HTML="$TEST_DIR"
export NGINX_CONFIG_FILE="$TEST_DIR/test.conf"
export NGINX_TEMPLATES_DIR="$ROOT_DIR"
export MAX_BODY_SIZE="555M"
export APP_VERSION="test-version"

# environment
export APP_ENV="test&entrypoint<env>"
export MSAL_CLIENT_ID="696724da-f71f-40c4-9dce-53ab2bc8e0cb"
export MSAL_AUTHORITY="https://login.microsoftonline.com/5ac40c21-50a2-414f-93d1-495d1324322b"
export MSAL_REDIRECT_URI="http://localhost:3000"
export MSAL_SCOPES="api://localhost:3000/e5bfd847-4b36-4766-9b1b-3b6f2c4c41c3/access_as_user"


#Copy source files to test directory
cp -r "$SRC_DIR" "$TEST_SRC"
touch "$NGINX_CONFIG_FILE"

# Run the actual script
FAILURES=0
if ! LOG_DIR=$TEST_DIR ./entrypoint.sh; then
  echo "FAIL: entrypoint refused to start with valid manifests" >&2
  FAILURES=$((FAILURES + 1))
fi

# Remove backup files created by sed
find "$TEST_DIR" -type f -name '*-e' -exec rm {} +

# Compare the original and test src directories
diff -ru "$SRC_DIR" "$TEST_SRC"

# Compare the original and test manifest files
diff -u "$MANIFEST_OFFICE_FILE" "$TEST_MANIFEST_OFFICE"
diff -u "$MANIFEST_OUTLOOK_FILE" "$TEST_MANIFEST_OUTLOOK"
diff -u "$ROOT_DIR/nginx.conf.template" "$NGINX_CONFIG_FILE"

# Uploads go through /proxy/, so it must carry the configured body size instead of nginx's 1 MiB default
echo
echo "Upload body size:"
PROXY_LOCATION=$(awk '/location \/proxy\/ \{/,/^    \}/' "$NGINX_CONFIG_FILE")
if echo "$PROXY_LOCATION" | grep -qF "client_max_body_size $MAX_BODY_SIZE;"; then
  echo "PASS: /proxy/ sets client_max_body_size $MAX_BODY_SIZE"
else
  echo "FAIL: /proxy/ does not set client_max_body_size $MAX_BODY_SIZE" >&2
  FAILURES=$((FAILURES + 1))
fi

# Security headers apply to every page, including the taskpane, and restrict framing via CSP
echo
echo "Security headers:"
SECURITY_HEADERS_FILE="$TEST_DIR/security-headers.inc"
expect_header() {
  if grep -qF "add_header $1" "$SECURITY_HEADERS_FILE"; then
    echo "PASS: security headers contain $1"
  else
    echo "FAIL: security headers do not contain $1" >&2
    FAILURES=$((FAILURES + 1))
  fi
}
expect_header "Content-Security-Policy \"frame-ancestors 'self' https://*.officeapps.live.com https://*.office.com https://*.office365.com https://*.cloud.microsoft https://*.sharepoint.com\" always;"
expect_header "Referrer-Policy"
expect_header "Permissions-Policy"
expect_header "X-Content-Type-Options"
expect_header "Strict-Transport-Security"
for FORBIDDEN in "add_header X-Frame-Options" "add_header X-XSS-Protection" __FRAME_ANCESTORS__; do
  if grep -qF "$FORBIDDEN" "$SECURITY_HEADERS_FILE" "$NGINX_CONFIG_FILE"; then
    echo "FAIL: nginx config contains $FORBIDDEN" >&2
    FAILURES=$((FAILURES + 1))
  else
    echo "PASS: nginx config does not contain $FORBIDDEN"
  fi
done
# The server level and each location that sets its own add_header lines (/health and /) include them
INCLUDE_COUNT=$(grep -cF "include $SECURITY_HEADERS_FILE;" "$NGINX_CONFIG_FILE")
if [ "$INCLUDE_COUNT" -eq 3 ] && ! grep -qF "__SECURITY_HEADERS_FILE__" "$NGINX_CONFIG_FILE"; then
  echo "PASS: security headers are included at server level, in /health and in /"
else
  echo "FAIL: expected 3 includes of the security headers, found $INCLUDE_COUNT" >&2
  FAILURES=$((FAILURES + 1))
fi
TASKPANE_LOCATION=$(awk '/    location \/ \{/,/^    \}/' "$NGINX_CONFIG_FILE")
if echo "$TASKPANE_LOCATION" | grep -qF "include $SECURITY_HEADERS_FILE;"; then
  echo "PASS: / (taskpane) includes the security headers"
else
  echo "FAIL: / (taskpane) does not include the security headers" >&2
  FAILURES=$((FAILURES + 1))
fi

# FRAME_ANCESTORS overrides the allowed frame hosts and rejects values that could break the config
CASE_DIR="$TEST_DIR/frame-ancestors"
mkdir -p "$CASE_DIR"
cp "$MANIFEST_OFFICE_FILE" "$MANIFEST_OUTLOOK_FILE" "$CASE_DIR/"
if FRAME_ANCESTORS="https://*.office.com http://localhost:4000" NGINX_PUBLIC_HTML="$CASE_DIR" \
  NGINX_CONFIG_FILE="$CASE_DIR/test.conf" LOG_DIR="$CASE_DIR" ./entrypoint.sh > "$CASE_DIR/output.log" 2>&1 &&
  grep -qF "frame-ancestors 'self' https://*.office.com http://localhost:4000\"" "$CASE_DIR/security-headers.inc"; then
  echo "PASS: FRAME_ANCESTORS overrides the allowed frame hosts"
else
  echo "FAIL: FRAME_ANCESTORS does not override the allowed frame hosts" >&2
  FAILURES=$((FAILURES + 1))
fi
if FRAME_ANCESTORS='https://example.com"; add_header X-Evil 1; #' NGINX_PUBLIC_HTML="$CASE_DIR" \
  NGINX_CONFIG_FILE="$CASE_DIR/test.conf" LOG_DIR="$CASE_DIR" ./entrypoint.sh > "$CASE_DIR/output.log" 2>&1; then
  echo "FAIL: entrypoint started with an invalid FRAME_ANCESTORS" >&2
  FAILURES=$((FAILURES + 1))
else
  echo "PASS: entrypoint refuses an invalid FRAME_ANCESTORS"
fi

# Run the entrypoint against copies of both manifests, with the Outlook manifest modified by the
# given sed expression ("-" leaves it out), and expect it to refuse to start with the given error
# for the Outlook manifest. An optional fourth argument overrides FRONTEND_URL.
expect_manifest_rejected() {
  CASE_DESCRIPTION="$1"
  CASE_EXPECTED_ERROR="$2"
  CASE_DIR="$TEST_DIR/rejected"
  rm -rf "$CASE_DIR"
  mkdir -p "$CASE_DIR"
  cp "$MANIFEST_OFFICE_FILE" "$CASE_DIR/manifest-office.xml"
  if [ "$3" != "-" ]; then
    command sed -e "$3" "$MANIFEST_OUTLOOK_FILE" > "$CASE_DIR/manifest-outlook.xml"
  fi
  if FRONTEND_URL="${4:-$FRONTEND_URL}" NGINX_PUBLIC_HTML="$CASE_DIR" NGINX_CONFIG_FILE="$CASE_DIR/test.conf" \
    LOG_DIR="$CASE_DIR" ./entrypoint.sh > "$CASE_DIR/output.log" 2>&1; then
    echo "FAIL: $CASE_DESCRIPTION: entrypoint started" >&2
    FAILURES=$((FAILURES + 1))
  elif ! grep -qF "manifest-outlook.xml: $CASE_EXPECTED_ERROR" "$CASE_DIR/output.log"; then
    echo "FAIL: $CASE_DESCRIPTION: expected error '$CASE_EXPECTED_ERROR', got:" >&2
    grep "Error:" "$CASE_DIR/output.log" >&2
    FAILURES=$((FAILURES + 1))
  else
    echo "PASS: $CASE_DESCRIPTION"
  fi
}

echo
echo "Manifest validation:"
expect_manifest_rejected "missing manifest" "manifest is missing." "-"
expect_manifest_rejected "version below 1.0" "version '0.9.364' is lower than 1.0." \
  "s|<Version>.*</Version>|<Version>0.9.364</Version>|"
expect_manifest_rejected "malformed version" "version '1.0.0-dev' is not of the form n[.n[.n[.n]]]." \
  "s|<Version>.*</Version>|<Version>1.0.0-dev</Version>|"
expect_manifest_rejected "unreplaced placeholder" "unreplaced placeholders found:" \
  "s|<ProviderName>|<ProviderName>TO_REPLACE_UNKNOWN|"
expect_manifest_rejected "http frontend URL" "URLs must use https://:" "" "http://testfrontend.com"

exit "$FAILURES"
