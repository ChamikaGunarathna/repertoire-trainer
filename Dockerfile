FROM node:24-slim
WORKDIR /app
RUN chown node:node /app
# uid 1000, so files written into the bind mount stay owned by the host user
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN --mount=type=cache,target=/home/node/.npm,uid=1000,gid=1000 \
    npm ci --no-audit --no-fund --fetch-retries=6 --fetch-timeout=600000

COPY --chown=node:node . .
# 0.0.0.0 is inside the container only. compose.yaml publishes the port on loopback.
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]
