# SPDX-FileCopyrightText: 2025 INFO.nl
# SPDX-License-Identifier: EUPL-1.2+

FROM nginx/nginx-unprivileged:1.31.11-alpine3.24@sha256:91ef99031c8597c197829080207d8c44cf057ec0f9bbd3b1bfe5824281b4900c AS base

# Strip what the add-in does not use: the dynamic nginx modules (none is loaded) with the libraries
# they pull in, curl, and the package manager itself. The default pages are removed so the server
# never serves branded content.
USER root
RUN apk del --no-cache \
      nginx-module-geoip nginx-module-image-filter nginx-module-njs nginx-module-xslt curl && \
    apk del --no-cache apk-tools && \
    rm -rf /etc/apk /lib/apk /usr/share/apk /var/cache/apk && \
    rm -f /usr/share/nginx/html/index.html /usr/share/nginx/html/50x.html && \
    # Use UID > 10000 to avoid clashing with typical host UIDs (Snyk K8S-11)
    addgroup --system --gid 10001 nginxapp && \
    adduser --system --uid 10001 --ingroup nginxapp --no-create-home nginxapp && \
    mkdir -p /app/html && \
    chown -R nginxapp:nginxapp /app /usr/share/nginx/html /etc/nginx/conf.d

# Files deleted in a layer still take up space in the layers below, so flatten the stripped base
# into a single layer. The image configuration is not copied and is restated below.
FROM scratch
COPY --from=base / /
ENV PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin \
    NGINX_VERSION=1.31.11
ENTRYPOINT ["/docker-entrypoint.sh"]
CMD ["nginx", "-g", "daemon off;"]
STOPSIGNAL SIGQUIT

# Environment variable for application version, this should be supplied during build
ARG APP_VERSION
ENV APP_VERSION=${APP_VERSION:-unknown}

# Stage static files in /app/html; entrypoint.sh copies them to the writable
# /usr/share/nginx/html emptyDir volume at container startup
COPY --chown=nginxapp:nginxapp ./dist/ /app/html/

# Copy entrypoint and nginx config templates
COPY --chmod=755 ./entrypoint.sh /docker-entrypoint.d/entrypoint.sh
COPY ./nginx.conf.template /etc/nginx/
COPY ./nginx.https.template /etc/nginx/
COPY ./security-headers.template /etc/nginx/

USER 10001

EXPOSE 8080
