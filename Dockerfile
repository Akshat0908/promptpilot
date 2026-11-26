FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY --chown=node:node package.json server.mjs ./
COPY --chown=node:node public ./public
COPY --chown=node:node lib ./lib
USER node
ENV PORT=8080
EXPOSE 8080
CMD ["node", "server.mjs"]
