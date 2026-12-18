FROM node:24.24.0-alpine3.24@sha256:0a86784c21bbebb1d901d01fcfb06659da580c0d7e81a712d93e4fa2fb3a89f0 AS build
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Keep the build tree and development dependencies out of the image layers.
RUN --mount=type=bind,target=/app,rw npm ci --include=dev --no-fund && \
    npm run build && \
    cp -a .next/standalone /out && \
    cp -a .next/static /out/.next/static && \
    cp -a public /out/public

FROM alpine:3.24.4@sha256:f59abe656b692d901e184be3445e084786602108599d2a51d229c0f5a48c71bf
RUN apk upgrade --no-cache && apk add --no-cache libstdc++ libatomic
COPY --from=build /usr/local/bin/node /usr/local/bin/node
WORKDIR /app
ENV NODE_ENV=production
RUN addgroup -S node && adduser -S -G node node
COPY --from=build --chown=node:node /out/ ./
USER node
CMD ["node", "server.js"]
