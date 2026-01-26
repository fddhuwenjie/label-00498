# Use nginx to serve static files
FROM --platform=$TARGETPLATFORM nginx:alpine AS runtime

# Copy static files
COPY index.html style.css game-fixed.js /usr/share/nginx/html/
RUN cp /usr/share/nginx/html/game-fixed.js /usr/share/nginx/html/game.js

# Copy nginx configuration
RUN echo 'server { \
    listen 80; \
    server_name localhost; \
    root /usr/share/nginx/html; \
    index index.html; \
    location / { \
        try_files $uri $uri/ /index.html; \
    } \
}' > /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
