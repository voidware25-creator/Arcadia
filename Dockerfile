FROM node:20-alpine

WORKDIR /usr/src/app

COPY package.json .

RUN corepack enable \
  && corepack prepare pnpm@latest --activate \
  && pnpm install --prod

COPY . .

EXPOSE 8000
ENV NODE_ENV=production
CMD ["node", "server.js"]
