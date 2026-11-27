FROM node:22-alpine AS deps
WORKDIR /app
RUN apk add --no-cache openssl
COPY package.json package-lock.json ./
COPY prisma ./prisma
RUN npm ci

FROM node:22-alpine AS build
WORKDIR /app
RUN apk add --no-cache openssl
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:22-alpine AS run
WORKDIR /app
RUN apk add --no-cache openssl
ENV NODE_ENV=production
# Full node_modules kept on purpose: migrate + seed run at container start.
COPY --from=build /app ./
EXPOSE 3010
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && npm run start"]
