FROM php:8.3-apache

RUN apt-get update \
    && apt-get install -y --no-install-recommends curl libpq-dev \
    && rm -rf /var/lib/apt/lists/* \
    && docker-php-ext-install pdo_pgsql

COPY api/ /var/www/html/api/

HEALTHCHECK --interval=10s --timeout=5s --retries=6 --start-period=30s \
  CMD curl -fs http://localhost/api/health.php | grep -q '"ok":true' || exit 1

EXPOSE 80
