# SPDX-FileCopyrightText: 2025 INFO.nl
# SPDX-License-Identifier: EUPL-1.2+
FROM node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS base

# The backend is a single bundled app.js, so npm/npx, the image's entrypoint and the package manager
# are not needed at runtime
RUN rm -rf /usr/local/lib/node_modules /usr/local/bin/npm /usr/local/bin/npx \
      /usr/local/bin/docker-entrypoint.sh && \
    apk del --no-cache apk-tools && \
    rm -rf /etc/apk /lib/apk /usr/share/apk /var/cache/apk && \
    # Create non-root user with UID > 10000 to avoid host UID clash (Snyk K8S-11)
    addgroup --system --gid 10001 app && \
    adduser --system --uid 10001 --ingroup app --no-create-home app && \
    mkdir /app && chown app:app /app

# Files deleted in a layer still take up space in the layers below, so flatten the stripped base
# into a single layer. The image configuration is not copied and is restated below.
FROM scratch
COPY --from=base / /
ENV PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
    NODE_VERSION=26.15.1

# Debug logging is off in production. Override at container start to enable it, for example with
# `docker run -e NODE_ENV=development`
ENV NODE_ENV=production

# Set the working directory
WORKDIR /app

# Copy bundled application
COPY --chown=app:app dist/app.js ./

# Copy generated types (needed at runtime)
COPY --chown=app:app dist/generated ./generated

# Copy entrypoint script and make it executable
COPY --chown=app:app --chmod=755 entrypoint.sh ./

USER 10001

# Expose ports
EXPOSE 3003

# Set the entry point to the startup script
ENTRYPOINT ["./entrypoint.sh"]
