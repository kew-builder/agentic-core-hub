# Production build served by nginx, which also proxies /api to the API container.
# Runtime settings: KEYCLOAK_URL (CSP connect-src); mount your own /usr/share/nginx/html/auth-config.json.
FROM node:22-alpine AS build
WORKDIR /src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine
COPY default.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /src/dist/web/browser /usr/share/nginx/html
EXPOSE 8080
