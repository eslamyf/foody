# --- Stage 1: Build & Dependencies ---
FROM node:20-alpine AS builder

WORKDIR /usr/src/app

COPY package*.json ./

RUN npm ci

COPY . .

# --- Stage 2: Production Release ---
FROM node:20-alpine AS runner

WORKDIR /usr/src/app

ENV NODE_ENV=production

COPY package*.json ./

RUN npm ci --only=production && npm cache clean --force

COPY --from=builder /usr/src/app/src ./src
COPY --from=builder /usr/src/app/server.js ./server.js

# Ensure logs directory exists and is owned by the node user
RUN mkdir -p logs && chown -R node:node logs

USER node

EXPOSE 5000

CMD ["node", "server.js"]
