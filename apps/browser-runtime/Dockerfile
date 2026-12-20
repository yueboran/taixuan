FROM docker.m.daocloud.io/library/node:22-bookworm-slim
ENV DEBIAN_FRONTEND=noninteractive PLAYWRIGHT_BROWSERS_PATH=/opt/starmap-browsers DISPLAY=:99
WORKDIR /app
RUN corepack enable && corepack prepare pnpm@11.12.0 --activate
COPY apps/browser-runtime/package.json apps/browser-runtime/pnpm-lock.yaml ./apps/browser-runtime/
RUN pnpm --dir apps/browser-runtime install --frozen-lockfile
COPY apps/social-media/package.json apps/social-media/pnpm-lock.yaml ./apps/social-media/
RUN pnpm --dir apps/social-media install --frozen-lockfile
RUN node apps/browser-runtime/node_modules/playwright-core/cli.js install-deps chromium \
 && apt-get update && apt-get install -y --no-install-recommends xvfb x11-utils fluxbox x11vnc novnc websockify tini fonts-noto-cjk \
 && rm -rf /var/lib/apt/lists/*
RUN node apps/browser-runtime/node_modules/playwright-core/cli.js install chromium --no-shell
COPY apps ./apps
RUN mkdir -p /app/apps/social-media/数据 /app/apps/page-studio/数据 \
 && chown -R node:node /app /opt/starmap-browsers
USER node
EXPOSE 43825 6080
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["sh", "/app/apps/browser-runtime/container-entrypoint.sh"]
