FROM alpine:3.24.4@sha256:f59abe656b692d901e184be3445e084786602108599d2a51d229c0f5a48c71bf AS runtime
RUN apk upgrade --no-cache && apk add --no-cache libstdc++ libatomic
COPY --from=node:24.24.0-alpine3.24@sha256:0a86784c21bbebb1d901d01fcfb06659da580c0d7e81a712d93e4fa2fb3a89f0 /usr/local/bin/node /usr/local/bin/node
WORKDIR /app

FROM runtime AS installer
COPY --from=oven/bun:1.5.0-alpine@sha256:7e147893b5d516a55e86dddb9e2613c9ff255533f43d88ae870f5fc86e897645 /usr/local/bin/bun /usr/local/bin/bun

FROM installer AS build
ENV NEXT_TELEMETRY_DISABLED=1
# Install from the npm lock in a disposable mount. Only standalone output persists.
RUN --mount=type=cache,target=/root/.bun/install/cache --mount=type=bind,target=/app,rw bun install --frozen-lockfile --ignore-scripts && \
    node --run build && \
    cp -a .next/standalone /out && \
    cp -a .next/static /out/.next/static && \
    cp -a public /out/public

FROM runtime
ENV NODE_ENV=production
RUN addgroup -S node && adduser -S -G node node
COPY --from=build --chown=node:node /out/ ./
USER node
CMD ["node", "server.js"]
