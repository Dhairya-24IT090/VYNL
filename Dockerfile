FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf.template /etc/nginx/conf.d/default.conf.template
EXPOSE 80

CMD ["/bin/sh", "-c", "BACKEND_URL=\"${BACKEND_URL:-$VITE_BACKEND_URL}\" && STREAMING_URL=\"${STREAMING_URL:-$VITE_STREAMING_URL}\" && : \"${BACKEND_URL:?BACKEND_URL or VITE_BACKEND_URL is required}\" && : \"${STREAMING_URL:?STREAMING_URL or VITE_STREAMING_URL is required}\" && export BACKEND_URL=\"${BACKEND_URL%/}\" STREAMING_URL=\"${STREAMING_URL%/}\" && envsubst '${BACKEND_URL} ${STREAMING_URL}' < /etc/nginx/conf.d/default.conf.template > /etc/nginx/conf.d/default.conf && exec nginx -g 'daemon off;'"]
