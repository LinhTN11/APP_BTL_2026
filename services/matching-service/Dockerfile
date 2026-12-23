FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY openapi.yaml ./openapi.yaml
RUN mkdir -p /app/data
ENV PORT=3002
ENV DATA_DIR=/app/data
ENV PROFILE_SERVICE_URL=http://profile-service:3001
ENV CHAT_SERVICE_URL=http://chat-service:3003
ENV INTER_SERVICE_TIMEOUT_MS=2000
ENV INTER_SERVICE_MAX_RETRIES=2
ENV CIRCUIT_FAILURE_THRESHOLD=3
ENV CIRCUIT_RESET_TIMEOUT_MS=10000
EXPOSE 3002
CMD ["node", "src/server.mjs"]
