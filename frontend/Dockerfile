FROM node:26-bookworm-slim AS build
WORKDIR /app
RUN npm install --global pnpm@12.26.0
COPY . .
RUN pnpm install --frozen-lockfile
ENV VITE_API_MODE=django
RUN pnpm run build && test -s build/200.html

FROM nginx:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/build/ /srv/app/
USER nginx
EXPOSE 8080
ENTRYPOINT ["nginx", "-g", "daemon off;", "-c", "/etc/nginx/frontend.conf"]
COPY nginx-main.conf /etc/nginx/frontend.conf
