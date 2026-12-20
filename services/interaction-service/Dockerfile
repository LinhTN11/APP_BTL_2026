FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY openapi.yaml ./openapi.yaml
RUN mkdir -p /app/data
ENV PORT=3002
ENV DATA_DIR=/app/data
ENV PROFILE_SERVICE_URL=http://profile-service:3001
ENV INTER_SERVICE_TIMEOUT_MS=2000
ENV INTER_SERVICE_MAX_RETRIES=2
EXPOSE 3002
CMD ["node", "src/server.mjs"]
