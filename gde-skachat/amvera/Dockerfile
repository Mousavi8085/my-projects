FROM nginx:alpine
COPY . /tmp/src
RUN set -e; H=/usr/share/nginx/html; rm -rf $H/*; mkdir -p $H/partner; cd /tmp/src; \
    for f in partner__*; do mv "$f" "$H/partner/${f#partner__}"; done; \
    mv nginx.conf /etc/nginx/conf.d/default.conf; rm -f Dockerfile amvera.yml; cp -r . $H/; rm -rf /tmp/src
EXPOSE 80
