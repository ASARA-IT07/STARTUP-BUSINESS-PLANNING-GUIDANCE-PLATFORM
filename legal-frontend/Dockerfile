# For the local demo only (legal-backend/docker-compose.demo.yml).
FROM node:24-alpine
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

COPY . .
# These are built into the pages, so they are set before the build.
ARG NEXT_PUBLIC_API_URL
ARG NEXT_PUBLIC_EVIDENCE_REVIEW=off
ENV NEXT_PUBLIC_API_MODE=http \
    NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL \
    NEXT_PUBLIC_EVIDENCE_REVIEW=$NEXT_PUBLIC_EVIDENCE_REVIEW \
    NEXT_PUBLIC_DEMO_SIGN_IN=on \
    NEXT_TELEMETRY_DISABLED=1
RUN npm run build && chown -R node:node .next
USER node
CMD ["npx", "next", "start", "-H", "0.0.0.0", "-p", "3000"]
