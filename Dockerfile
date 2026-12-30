FROM node:24-alpine
WORKDIR /app
COPY package.json planner.js server.js ./
COPY public ./public
RUN mkdir /data && chown node /data
USER node
ENV DB_PATH=/data/planner.db
EXPOSE 3000
CMD ["node","server.js"]
