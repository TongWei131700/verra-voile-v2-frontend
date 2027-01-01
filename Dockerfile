FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG VERRA_RELEASE_SHA
ARG NEXT_PUBLIC_BASE_PATH=/verravoile
ENV NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH} VERRA_STANDALONE_BUILD=1 NEXT_TELEMETRY_DISABLED=1
RUN node -e 'const fs = require("node:fs"); const sha = process.env.VERRA_RELEASE_SHA; if (!/^[0-9a-f]{40}$/.test(sha)) throw new Error("Invalid release SHA"); fs.writeFileSync("public/deploy-version.json", JSON.stringify({ sha }) + "\n");' \
    && npm run build

FROM node:24-bookworm-slim AS runtime
WORKDIR /app
ARG VERRA_RELEASE_SHA
ARG NEXT_PUBLIC_BASE_PATH=/verravoile
LABEL org.opencontainers.image.source="https://github.com/TongWei131700/verra-voile-v2-frontend" \
      org.opencontainers.image.revision="${VERRA_RELEASE_SHA}"
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 NEXT_PUBLIC_BASE_PATH=${NEXT_PUBLIC_BASE_PATH} HOSTNAME=0.0.0.0 PORT=3000
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static
COPY --from=build --chown=node:node /app/public ./public
COPY --from=build --chown=node:node /app/server/scenes/player.html ./server/scenes/player.html
RUN mkdir -p /app/.inspiration-photos && chown node:node /app/.inspiration-photos
USER node
EXPOSE 3000
CMD ["node", "server.js"]
