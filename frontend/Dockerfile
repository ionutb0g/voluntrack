FROM node:26-bookworm-slim

WORKDIR /app
RUN npm install --global pnpm@12.26.0

COPY . .
RUN pnpm install --frozen-lockfile

CMD ["pnpm", "dev", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
