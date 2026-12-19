FROM node:22-alpine AS build

WORKDIR /workspace/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci

COPY frontend/ ./
COPY sample_data/ /workspace/sample_data/
ARG VITE_API_BASE_URL=
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN npm run build

FROM nginx:stable-alpine
ENV PORT=80 \
    API_UPSTREAM=api:8000 \
    NGINX_ENVSUBST_FILTER=^(PORT|API_UPSTREAM|NGINX_RESOLVER)$
COPY frontend/nginx.conf /etc/nginx/templates/default.conf.template
COPY frontend/docker-entrypoint.d/05-dns-resolver.envsh /docker-entrypoint.d/05-dns-resolver.envsh
RUN chmod +x /docker-entrypoint.d/05-dns-resolver.envsh
COPY --from=build /workspace/frontend/dist /usr/share/nginx/html

EXPOSE 80
