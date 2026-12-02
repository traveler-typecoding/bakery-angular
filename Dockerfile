# =============================================================================
# base: Node toolchain with deps installed
# =============================================================================
# Keep in sync with .nvmrc and package.json "engines".
FROM node:24.22.2-alpine AS base
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# =============================================================================
# dev: ng serve with live reload (source bind-mounted via compose if desired)
# =============================================================================
FROM base AS dev
COPY . .
# ng serve proxies /api to the backend container (see proxy.conf.mjs).
ENV API_PROXY_TARGET=http://backend:8080
EXPOSE 4200
# --host 0.0.0.0 so the dev server is reachable from outside the container.
CMD ["npm", "run", "start", "--", "--host", "0.0.0.0", "--poll", "500"]

# =============================================================================
# build: produce static assets
# =============================================================================
FROM base AS build
COPY . .
RUN npm run build

# =============================================================================
# prod: serve static files with nginx
# =============================================================================
FROM nginx:1.27-alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Angular writes the browser bundle to dist/<project>/browser.
COPY --from=build /app/dist/bakery-angular/browser/ /usr/share/nginx/html/
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
