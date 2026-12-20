FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
ENV PORT=8080
ENV PROFILE_SERVICE_URL=http://profile-service:3001
ENV INTERACTION_SERVICE_URL=http://interaction-service:3002
ENV GATEWAY_TIMEOUT_MS=5000
EXPOSE 8080
CMD ["node", "src/server.mjs"]
