FROM node:20-alpine

RUN mkdir -p /app
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

RUN npm run build

ENV NODE_ENV=production
ENV PORT=3006
ENV LISTEN_HOST=0.0.0.0

EXPOSE 3006

CMD ["npx", "tsx", "server.ts"]
