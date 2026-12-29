FROM caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY index.html LICENSES.txt /srv/
COPY js /srv/js
COPY a /srv/a
COPY s1 /srv/s1
