ARG NODE_VERSION=24.21.0
ARG ALPINE_VERSION=3.24
ARG PORT="9093"

FROM node:${NODE_VERSION}-alpine AS builder
WORKDIR /usr/src/app
RUN corepack enable
COPY package.json package-lock.json .
COPY apps/configurator/package.json apps/configurator/package.json
RUN npm ci
COPY apps/configurator ./apps/configurator
RUN npm run build:prod -w nutin-configurator
# The demo page (src/index.html) is for dev only: the server ships widget.js and its assets.
RUN rm -f apps/configurator/dist/src/index.html apps/configurator/dist/src/index.html.gz apps/configurator/dist/src/index.html.br

FROM alpine:${ALPINE_VERSION}
ARG PORT
ENV PORT=${PORT}

RUN apk add --no-cache nginx nginx-mod-http-brotli

RUN rm -f /etc/nginx/http.d/default.conf
COPY --from=builder /usr/src/app/apps/configurator/tools/docker/nginx.conf /etc/nginx/http.d/default.conf
COPY --from=builder /usr/src/app/apps/configurator/tools/docker/security.conf /etc/nginx/nutin/security.conf
COPY --from=builder /usr/src/app/apps/configurator/tools/docker/cors.conf /etc/nginx/nutin/cors.conf
COPY --from=builder /usr/src/app/apps/configurator/dist/src /usr/share/nginx/html

EXPOSE ${PORT}

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:9093/health || exit 1

CMD ["nginx", "-g", "daemon off;"]