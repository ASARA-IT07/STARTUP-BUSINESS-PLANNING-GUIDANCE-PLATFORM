# For the local demo only (docker-compose.demo.yml). The sign-in is a stand-in,
# so this must never be put on a public server.
FROM node:24-alpine
RUN apk add --no-cache openssl
WORKDIR /app

# "npm ci" also writes the database client, which needs the schema.
COPY package.json package-lock.json prisma.config.ts ./
COPY prisma ./prisma
RUN npm ci

COPY . .
RUN npm run build && mkdir -p storage && chown node:node storage
USER node

# Brings the database up to date, adds missing demo rows, then starts.
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node dist/main.js"]
