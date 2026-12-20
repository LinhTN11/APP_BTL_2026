FROM node:24-alpine
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY openapi.yaml ./openapi.yaml
RUN mkdir -p /app/data
ENV PORT=3001
ENV DATA_DIR=/app/data
EXPOSE 3001
CMD ["node", "src/server.mjs"]
