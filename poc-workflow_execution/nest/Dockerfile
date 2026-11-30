FROM node:22-slim AS build
WORKDIR /app
COPY nest/package*.json nest/tsconfig.json ./
RUN npm ci
COPY nest/src ./src
COPY shared/ ../shared/
RUN npx tsc --outDir dist --rootDir ..

FROM node:22-slim
WORKDIR /app
ENV NODE_ENV=production
COPY nest/package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/dist ./dist
USER node
EXPOSE 3000
CMD ["node", "dist/app/src/main.js"]
