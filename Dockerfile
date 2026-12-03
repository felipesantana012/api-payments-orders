FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY --chown=node:node src ./src
COPY --chown=node:node .sequelizerc ./

EXPOSE 3000

USER node

CMD ["npm", "start"]
